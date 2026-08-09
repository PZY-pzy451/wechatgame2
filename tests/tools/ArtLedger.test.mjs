import { describe, expect, it } from 'vitest';
import { validateArtLedger } from '../../tools/art-ledger-core.mjs';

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
});
