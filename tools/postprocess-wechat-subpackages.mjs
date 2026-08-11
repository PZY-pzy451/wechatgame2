import { resolve } from 'node:path';

import { postprocessWechatSubpackages } from './wechat-subpackage-postprocess-core.mjs';

const root = process.argv[2];
if (!root) throw new Error('Usage: node tools/postprocess-wechat-subpackages.mjs <build-root>');

const result = postprocessWechatSubpackages(resolve(root), ['art', 'resources']);
console.log(`PASS: moved WeChat subpackages ${result.moved.join(', ')}`);
