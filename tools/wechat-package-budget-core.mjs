import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export const WECHAT_MAIN_BUDGET_BYTES = 4 * 1024 * 1024;
// Keep a conservative project gate below the platform envelope so account- and
// version-specific packaging overhead cannot consume the entire allowance.
export const WECHAT_TOTAL_BUDGET_BYTES = 20 * 1024 * 1024;

function isCanonicalSubpackage(entry) {
  return typeof entry?.name === 'string'
    && /^[a-z0-9_-]+$/u.test(entry.name)
    && entry.root === `subpackages/${entry.name}/`;
}

function readDeclaredSubpackageRoots(root) {
  const gamePath = join(root, 'game.json');
  if (!existsSync(gamePath)) return new Set();
  const game = JSON.parse(readFileSync(gamePath, 'utf8'));
  const entries = Array.isArray(game.subpackages) ? game.subpackages : [];
  return new Set(entries.filter(isCanonicalSubpackage).map((entry) => entry.root));
}

export function measureWechatPackage(root) {
  let totalBytes = 0;
  let mainBytes = 0;
  const declaredRoots = readDeclaredSubpackageRoots(root);
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(path);
        continue;
      }
      const bytes = statSync(path).size;
      totalBytes += bytes;
      const packagePath = relative(root, path).replaceAll('\\', '/');
      const belongsToDeclaredSubpackage = [...declaredRoots]
        .some((declaredRoot) => packagePath.startsWith(declaredRoot));
      if (!belongsToDeclaredSubpackage) mainBytes += bytes;
    }
  };
  walk(root);
  return { totalBytes, mainBytes };
}

export function validateWechatPackageBudget(measurement) {
  const errors = [];
  if (measurement.mainBytes > WECHAT_MAIN_BUDGET_BYTES) {
    errors.push(`main package exceeds 4 MiB: ${measurement.mainBytes}`);
  }
  if (measurement.totalBytes > WECHAT_TOTAL_BUDGET_BYTES) {
    errors.push(`total package exceeds project budget of 20 MiB: ${measurement.totalBytes}`);
  }
  return errors;
}

export function validateWechatPackageLayout(root, requiredBundles) {
  const errors = [];
  const gamePath = join(root, 'game.json');
  const srcPath = join(root, 'src');
  if (!existsSync(gamePath)) return ['missing game.json'];
  const settingsFiles = existsSync(srcPath)
    ? readdirSync(srcPath).filter((name) => /^settings.*\.json$/u.test(name))
    : [];
  if (settingsFiles.length !== 1) {
    return [`expected exactly one runtime settings json; found ${settingsFiles.length}`];
  }

  const game = JSON.parse(readFileSync(gamePath, 'utf8'));
  const settings = JSON.parse(readFileSync(join(srcPath, settingsFiles[0]), 'utf8'));
  const gameSubpackages = Array.isArray(game.subpackages) ? game.subpackages : [];
  const packageNames = new Set();
  const packageRoots = new Set();
  for (const entry of gameSubpackages) {
    const name = typeof entry?.name === 'string' ? entry.name : String(entry?.name);
    const packageRoot = typeof entry?.root === 'string' ? entry.root : String(entry?.root);
    if (packageNames.has(name)) errors.push(`duplicate game.json subpackage name: ${name}`);
    packageNames.add(name);
    if (packageRoots.has(packageRoot)) errors.push(`duplicate game.json subpackage root: ${packageRoot}`);
    packageRoots.add(packageRoot);
    if (!isCanonicalSubpackage(entry)) {
      errors.push(`invalid game.json subpackage root for ${name}: ${packageRoot}`);
      continue;
    }
    if (!existsSync(join(root, 'subpackages', name))) {
      errors.push(`declared game.json subpackage directory is missing: ${packageRoot}`);
    }
  }
  const runtimeSubpackages = Array.isArray(settings.assets?.subpackages)
    ? settings.assets.subpackages
    : [];
  const gamePackageNames = new Set(
    gameSubpackages.filter(isCanonicalSubpackage).map((entry) => entry.name),
  );
  const runtimePackageNames = new Set(
    runtimeSubpackages.filter((name) => typeof name === 'string'),
  );
  for (const name of gamePackageNames) {
    if (!runtimePackageNames.has(name)) {
      errors.push(`game.json subpackage missing from runtime settings: ${name}`);
    }
  }
  for (const name of runtimePackageNames) {
    if (!gamePackageNames.has(name)) {
      errors.push(`runtime settings subpackage missing from game.json: ${name}`);
    }
  }
  for (const name of requiredBundles) {
    const expectedRoot = `subpackages/${name}/`;
    if (!gameSubpackages.some((entry) => entry?.name === name && entry.root === expectedRoot)) {
      errors.push(`game.json does not declare subpackage ${name} at ${expectedRoot}`);
    }
    if (!runtimeSubpackages.includes(name)) {
      errors.push(`runtime settings do not declare subpackage ${name}`);
    }
    if (!existsSync(join(root, 'subpackages', name, 'config.json'))) {
      errors.push(`subpackage ${name} has no config.json`);
    }
  }
  return errors;
}
