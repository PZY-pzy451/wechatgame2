import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function unique(values) {
  return [...new Set(values)];
}

export function postprocessWechatSubpackages(root, bundleNames) {
  if (new Set(bundleNames).size !== bundleNames.length) {
    throw new Error('bundle names must be unique');
  }
  for (const name of bundleNames) {
    if (!/^[a-z0-9_-]+$/u.test(name)) throw new Error(`invalid bundle name: ${name}`);
  }
  const gamePath = join(root, 'game.json');
  if (!existsSync(gamePath)) throw new Error(`missing WeChat game.json: ${gamePath}`);

  const srcPath = join(root, 'src');
  const settingsFiles = existsSync(srcPath)
    ? readdirSync(srcPath).filter((name) => /^settings.*\.json$/u.test(name))
    : [];
  if (settingsFiles.length !== 1) {
    throw new Error(`expected exactly one runtime settings json; found ${settingsFiles.length}`);
  }
  const settingsPath = join(srcPath, settingsFiles[0]);
  const game = readJson(gamePath);
  const settings = readJson(settingsPath);
  if (!Array.isArray(game.subpackages)) throw new Error('game.json subpackages must be an array');
  if (!settings.assets || !Array.isArray(settings.assets.subpackages)) {
    throw new Error(`${basename(settingsPath)} assets.subpackages must be an array`);
  }

  const moves = bundleNames.map((name) => {
    const source = join(root, 'assets', name);
    const destination = join(root, 'subpackages', name);
    if (!existsSync(source)) throw new Error(`missing built bundle ${name}: ${source}`);
    if (!existsSync(join(source, 'config.json'))) {
      throw new Error(`bundle ${name} has no config.json`);
    }
    if (existsSync(destination)) throw new Error(`subpackage destination already exists: ${destination}`);
    return { name, source, destination };
  });

  mkdirSync(join(root, 'subpackages'), { recursive: true });
  for (const move of moves) renameSync(move.source, move.destination);

  const retainedGamePackages = game.subpackages.filter(
    (entry) => !bundleNames.includes(entry?.name),
  );
  game.subpackages = [
    ...retainedGamePackages,
    ...bundleNames.map((name) => ({ name, root: `subpackages/${name}/` })),
  ];
  settings.assets.subpackages = unique([
    ...settings.assets.subpackages,
    ...bundleNames,
  ]);
  writeFileSync(gamePath, `${JSON.stringify(game, null, 4)}\n`, 'utf8');
  writeFileSync(settingsPath, JSON.stringify(settings), 'utf8');

  return { moved: [...bundleNames], settingsPath };
}
