import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { postprocessWechatSubpackages } from '../../tools/wechat-subpackage-postprocess-core.mjs';

describe('WeChat subpackage postprocess', () => {
  it('moves complete bundles and synchronizes both runtime declarations', () => {
    const root = mkdtempSync(join(tmpdir(), 'shanhai-subpackages-'));
    mkdirSync(join(root, 'assets', 'art', 'native'), { recursive: true });
    mkdirSync(join(root, 'assets', 'resources', 'native'), { recursive: true });
    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'assets', 'art', 'config.json'), '{}');
    writeFileSync(join(root, 'assets', 'art', 'native', 'hero.png'), 'hero');
    writeFileSync(join(root, 'assets', 'resources', 'config.json'), '{}');
    writeFileSync(join(root, 'assets', 'resources', 'native', 'music.wav'), 'music');
    writeFileSync(join(root, 'game.json'), JSON.stringify({ subpackages: [] }));
    writeFileSync(join(root, 'src', 'settings.test.json'), JSON.stringify({
      assets: { subpackages: ['internal'], projectBundles: ['internal', 'art', 'resources'] },
    }));

    expect(postprocessWechatSubpackages(root, ['art', 'resources'])).toEqual({
      moved: ['art', 'resources'],
      settingsPath: join(root, 'src', 'settings.test.json'),
    });

    expect(existsSync(join(root, 'assets', 'art'))).toBe(false);
    expect(existsSync(join(root, 'subpackages', 'art', 'config.json'))).toBe(true);
    expect(existsSync(join(root, 'subpackages', 'resources', 'native', 'music.wav'))).toBe(true);
    expect(JSON.parse(readFileSync(join(root, 'game.json'), 'utf8')).subpackages).toEqual([
      { name: 'art', root: 'subpackages/art/' },
      { name: 'resources', root: 'subpackages/resources/' },
    ]);
    expect(JSON.parse(readFileSync(join(root, 'src', 'settings.test.json'), 'utf8'))
      .assets.subpackages).toEqual(['internal', 'art', 'resources']);
  });

  it('rejects a missing or malformed bundle before changing declarations', () => {
    const root = mkdtempSync(join(tmpdir(), 'shanhai-subpackages-'));
    mkdirSync(join(root, 'assets', 'art'), { recursive: true });
    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'game.json'), JSON.stringify({ subpackages: [] }));
    writeFileSync(join(root, 'src', 'settings.test.json'), JSON.stringify({
      assets: { subpackages: [] },
    }));

    expect(() => postprocessWechatSubpackages(root, ['art']))
      .toThrow('bundle art has no config.json');
    expect(JSON.parse(readFileSync(join(root, 'game.json'), 'utf8')).subpackages).toEqual([]);
  });

  it('rejects duplicate or unsafe bundle names before reading build output', () => {
    expect(() => postprocessWechatSubpackages('unused', ['art', 'art']))
      .toThrow('bundle names must be unique');
    expect(() => postprocessWechatSubpackages('unused', ['../art']))
      .toThrow('invalid bundle name: ../art');
  });
});
