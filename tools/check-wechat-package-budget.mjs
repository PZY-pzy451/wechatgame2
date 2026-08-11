import { resolve } from 'node:path';

import {
  measureWechatPackage,
  validateWechatPackageBudget,
  validateWechatPackageLayout,
} from './wechat-package-budget-core.mjs';

const roots = process.argv.slice(2);
if (roots.length === 0) throw new Error('provide at least one WeChat build directory');

let failed = false;
for (const rawRoot of roots) {
  const root = resolve(rawRoot);
  const measurement = measureWechatPackage(root);
  const errors = [
    ...validateWechatPackageBudget(measurement),
    ...validateWechatPackageLayout(root, ['art', 'resources']),
  ];
  if (errors.length > 0) {
    failed = true;
    for (const error of errors) console.error(`${rawRoot}: ${error}`);
  } else {
    console.log(
      `PASS: ${rawRoot} main=${(measurement.mainBytes / 1048576).toFixed(2)} MiB `
      + `total=${(measurement.totalBytes / 1048576).toFixed(2)} MiB`,
    );
  }
}
if (failed) process.exitCode = 1;
