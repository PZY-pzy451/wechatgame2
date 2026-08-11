import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';

import {
  measureWechatPackage,
  WECHAT_TOTAL_BUDGET_BYTES,
  validateWechatPackageLayout,
  validateWechatPackageBudget,
} from '../../tools/wechat-package-budget-core.mjs';

describe('WeChat package budget', () => {
  it('counts subpackages in total but not in the four MiB main package', () => {
    const root = mkdtempSync(join(tmpdir(), 'shanhai-package-'));
    mkdirSync(join(root, 'subpackages', 'art'), { recursive: true });
    const gameJson = JSON.stringify({
      subpackages: [{ name: 'art', root: 'subpackages/art/' }],
    });
    writeFileSync(join(root, 'game.json'), gameJson);
    writeFileSync(join(root, 'game.js'), Buffer.alloc(3 * 1024 * 1024));
    writeFileSync(join(root, 'subpackages', 'art', 'data.bin'), Buffer.alloc(8 * 1024 * 1024));

    expect(measureWechatPackage(root)).toEqual({
      mainBytes: 3 * 1024 * 1024 + Buffer.byteLength(gameJson),
      totalBytes: 11 * 1024 * 1024 + Buffer.byteLength(gameJson),
    });
  });

  it('counts an undeclared directory below subpackages as main-package content', () => {
    const root = mkdtempSync(join(tmpdir(), 'shanhai-package-'));
    mkdirSync(join(root, 'subpackages', 'hidden'), { recursive: true });
    const gameJson = JSON.stringify({ subpackages: [] });
    writeFileSync(join(root, 'game.json'), gameJson);
    writeFileSync(join(root, 'game.js'), Buffer.alloc(2 * 1024 * 1024));
    writeFileSync(join(root, 'subpackages', 'hidden', 'data.bin'), Buffer.alloc(3 * 1024 * 1024));

    expect(measureWechatPackage(root)).toEqual({
      mainBytes: 5 * 1024 * 1024 + Buffer.byteLength(gameJson),
      totalBytes: 5 * 1024 * 1024 + Buffer.byteLength(gameJson),
    });
  });

  it('rejects an oversized main package or total package', () => {
    expect(validateWechatPackageBudget({
      mainBytes: 4 * 1024 * 1024 + 1,
      totalBytes: WECHAT_TOTAL_BUDGET_BYTES + 1,
    })).toHaveLength(2);
  });

  it('accepts required bundles only when both WeChat and Cocos declare them', () => {
    const root = mkdtempSync(join(tmpdir(), 'shanhai-package-'));
    mkdirSync(join(root, 'subpackages', 'art'), { recursive: true });
    mkdirSync(join(root, 'subpackages', 'resources'), { recursive: true });
    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'subpackages', 'art', 'config.json'), '{}');
    writeFileSync(join(root, 'subpackages', 'resources', 'config.json'), '{}');
    writeFileSync(join(root, 'game.json'), JSON.stringify({
      subpackages: [
        { name: 'art', root: 'subpackages/art/' },
        { name: 'resources', root: 'subpackages/resources/' },
      ],
    }));
    writeFileSync(join(root, 'src', 'settings.test.json'), JSON.stringify({
      assets: { subpackages: ['art', 'resources'] },
    }));

    expect(validateWechatPackageLayout(root, ['art', 'resources'])).toEqual([]);
  });

  it('rejects a bundle omitted from either runtime declaration', () => {
    const root = mkdtempSync(join(tmpdir(), 'shanhai-package-'));
    mkdirSync(join(root, 'subpackages', 'art'), { recursive: true });
    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'subpackages', 'art', 'config.json'), '{}');
    writeFileSync(join(root, 'game.json'), JSON.stringify({ subpackages: [] }));
    writeFileSync(join(root, 'src', 'settings.test.json'), JSON.stringify({
      assets: { subpackages: [] },
    }));

    expect(validateWechatPackageLayout(root, ['art'])).toEqual([
      'game.json does not declare subpackage art at subpackages/art/',
      'runtime settings do not declare subpackage art',
    ]);
  });

  it('rejects drift anywhere in the complete WeChat and runtime subpackage sets', () => {
    const root = mkdtempSync(join(tmpdir(), 'shanhai-package-'));
    mkdirSync(join(root, 'subpackages', 'art'), { recursive: true });
    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'game.json'), JSON.stringify({
      subpackages: [{ name: 'art', root: 'subpackages/art/' }],
    }));
    writeFileSync(join(root, 'src', 'settings.test.json'), JSON.stringify({
      assets: { subpackages: ['ghost'] },
    }));

    expect(validateWechatPackageLayout(root, [])).toEqual(expect.arrayContaining([
      'game.json subpackage missing from runtime settings: art',
      'runtime settings subpackage missing from game.json: ghost',
    ]));
  });

  it('rejects duplicate and unsafe WeChat subpackage declarations', () => {
    const root = mkdtempSync(join(tmpdir(), 'shanhai-package-'));
    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'game.json'), JSON.stringify({
      subpackages: [
        { name: 'art', root: 'subpackages/art/' },
        { name: 'art', root: 'subpackages/art-copy/' },
        { name: 'escape', root: '../outside/' },
      ],
    }));
    writeFileSync(join(root, 'src', 'settings.test.json'), JSON.stringify({
      assets: { subpackages: [] },
    }));

    expect(validateWechatPackageLayout(root, [])).toEqual(expect.arrayContaining([
      'duplicate game.json subpackage name: art',
      'invalid game.json subpackage root for art: subpackages/art-copy/',
      'invalid game.json subpackage root for escape: ../outside/',
    ]));
  });
});
