import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

import { postprocessWechatSubpackages } from './wechat-subpackage-postprocess-core.mjs';
import {
  measureWechatPackage,
  validateWechatPackageBudget,
  validateWechatPackageLayout,
} from './wechat-package-budget-core.mjs';

const target = process.argv[2];
if (target !== 'web' && target !== 'wechat' && target !== 'wechat4') {
  throw new Error('Usage: node tools/build-cocos.mjs <web|wechat|wechat4>');
}

const projectRoot = process.cwd();
const creator = process.env.COCOS_CREATOR ??
  'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\CocosCreator.exe';
const configPath = resolve(
  projectRoot,
  'build-configs',
  target === 'web'
    ? 'web-mobile.json'
    : target === 'wechat4' ? 'wechatgame-four.json' : 'wechatgame.json',
);

if (!existsSync(creator)) throw new Error(`Cocos Creator executable not found: ${creator}`);
if (!existsSync(configPath)) throw new Error(`Cocos build config not found: ${configPath}`);

const result = spawnSync(
  creator,
  ['--project', projectRoot, '--build', `configPath=${configPath}`],
  { cwd: projectRoot, stdio: 'inherit', windowsHide: true },
);

if (result.error) throw result.error;
if (result.status !== 0 && result.status !== 36) {
  throw new Error(`Cocos Creator build failed with exit code ${String(result.status)}`);
}

const entry = join(
  projectRoot,
  'build',
  target === 'web' ? 'web-mobile' : target === 'wechat4' ? 'wechatgame-4p' : 'wechatgame',
  target === 'web' ? 'index.html' : 'game.json',
);
if (!existsSync(entry)) throw new Error(`Cocos build did not create ${entry}`);

if (target === 'wechat' || target === 'wechat4') {
  const result = postprocessWechatSubpackages(dirname(entry), ['art', 'resources']);
  console.log(`PASS: moved WeChat subpackages ${result.moved.join(', ')}`);
}

if (target === 'web') {
  const html = readFileSync(entry, 'utf8');
  if (!html.includes('rel="icon"')) {
    writeFileSync(entry, html.replace('<head>', '<head>\n  <link rel="icon" href="data:,">'), 'utf8');
  }
}

if (target === 'wechat4') {
  const modeEntry = join(projectRoot, 'build', 'wechatgame-4p', 'game.js');
  if (!existsSync(modeEntry)) throw new Error(`Cocos build did not create ${modeEntry}`);
  const gameEntry = readFileSync(modeEntry, 'utf8');
  if (!gameEntry.includes('__SHANHAI_PLAYER_COUNT__')) {
    writeFileSync(modeEntry, `globalThis.__SHANHAI_PLAYER_COUNT__ = 4;\n${gameEntry}`, 'utf8');
  }
}

if (target === 'wechat' || target === 'wechat4') {
  const buildRoot = dirname(entry);
  const measurement = measureWechatPackage(buildRoot);
  const errors = [
    ...validateWechatPackageBudget(measurement),
    ...validateWechatPackageLayout(buildRoot, ['art', 'resources']),
  ];
  if (errors.length > 0) {
    throw new Error(`WeChat release gate failed:\n${errors.map((error) => `- ${error}`).join('\n')}`);
  }
  const toMiB = (bytes) => (bytes / (1024 * 1024)).toFixed(2);
  console.log(
    `PASS: WeChat release gate main=${toMiB(measurement.mainBytes)} MiB total=${toMiB(measurement.totalBytes)} MiB`,
  );
}

console.log(`PASS: Cocos Creator ${target} build created ${entry}`);
