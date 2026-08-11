import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  createSeedLedger,
  extractAssetRows,
  validateArtLedger,
} from '../../tools/art-ledger-core.mjs';

const valid = {
  id: 'AD-001',
  package: 'A',
  prompt: 'four original frontier guardians on one scale line',
  status: 'planned',
  rightsStatus: 'original-generated',
  sourceFiles: [],
  runtimeFiles: [],
};

describe('art ledger', () => {
  it('rejects duplicate, missing, and unknown IDs', () => {
    const unknown = { ...valid, id: 'AD-999' };
    const errors = validateArtLedger([valid, valid, unknown], ['AD-001', 'AD-002']);

    expect(errors).toContain('duplicate asset id: AD-001');
    expect(errors).toContain('missing required asset id: AD-002');
    expect(errors).toContain('unknown asset id: AD-999');
  });

  it('requires files before generated, approved, or integrated status', () => {
    const errors = validateArtLedger([{ ...valid, status: 'approved' }], ['AD-001']);

    expect(errors).toContain('approved asset has no source file: AD-001');
  });

  it('rejects invalid workflow, rights, and prompt values', () => {
    const errors = validateArtLedger([{
      ...valid,
      status: 'ready',
      rightsStatus: 'borrowed',
      prompt: '   ',
    }], ['AD-001']);

    expect(errors).toContain('invalid status: AD-001');
    expect(errors).toContain('invalid rights status: AD-001');
    expect(errors).toContain('missing prompt: AD-001');
  });

  it('requires a runtime file before marking an asset integrated', () => {
    const errors = validateArtLedger([{
      ...valid,
      status: 'integrated',
      sourceFiles: ['art_source/approved/AD-001/AD-001.png'],
    }], ['AD-001']);

    expect(errors).toContain('integrated asset has no runtime file: AD-001');
  });

  it('rejects missing or escaping source files when file validation is enabled', () => {
    const errors = validateArtLedger([{
      ...valid,
      status: 'approved',
      sourceFiles: [
        'art_source/approved/AD-001/missing.png',
        '../outside.png',
      ],
    }], ['AD-001'], {
      projectRoot: '/project',
      pathExists: () => false,
    });

    expect(errors).toContain('approved asset source file does not exist: AD-001: art_source/approved/AD-001/missing.png');
    expect(errors).toContain('approved asset source file escapes project root: AD-001: ../outside.png');
  });

  it('extracts the 142 case-sensitive asset rows from requirement 002', () => {
    const markdown = readFileSync(
      'docs/requirements/002-art-asset-production-list-and-prompts.md',
      'utf8',
    );
    const rows = extractAssetRows(markdown);

    expect(rows).toHaveLength(142);
    expect(new Set(rows.map((row) => row.id)).size).toBe(142);
    expect(rows).toContainEqual(expect.objectContaining({
      id: 'AD-001',
      package: 'A',
      prompt: expect.stringContaining('four original frontier guardian heroes'),
    }));
    expect(rows.some((row) => row.id === 'MON-BOSS-001')).toBe(true);
    expect(rows.some((row) => row.id === 'Boss' || row.id === 'ID')).toBe(false);
  });

  it('builds a deterministic planned ledger sorted by asset ID', () => {
    const ledger = createSeedLedger([
      { id: 'MON-BOSS-001', package: 'G', prompt: 'colossal original beast' },
      { id: 'AD-001', package: 'A', prompt: 'four original guardians' },
    ]);

    expect(ledger).toEqual([
      {
        id: 'AD-001',
        package: 'A',
        prompt: 'four original guardians',
        status: 'planned',
        rightsStatus: 'original-generated',
        sourceFiles: [],
        runtimeFiles: [],
        notes: [],
      },
      {
        id: 'MON-BOSS-001',
        package: 'G',
        prompt: 'colossal original beast',
        status: 'planned',
        rightsStatus: 'original-generated',
        sourceFiles: [],
        runtimeFiles: [],
        notes: [],
      },
    ]);
  });
});
