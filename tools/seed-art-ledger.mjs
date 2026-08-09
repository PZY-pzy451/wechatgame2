import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createSeedLedger, extractAssetRows } from './art-ledger-core.mjs';

const requirementPath = 'docs/requirements/002-art-asset-production-list-and-prompts.md';
const outputPath = 'art_source/asset-ledger.json';

const markdown = readFileSync(requirementPath, 'utf8');
const rows = extractAssetRows(markdown);
if (rows.length !== 142 || new Set(rows.map((row) => row.id)).size !== 142) {
  throw new Error(`expected 142 unique asset rows, found ${rows.length}`);
}

mkdirSync('art_source', { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(createSeedLedger(rows), null, 2)}\n`, 'utf8');
console.log(`seeded ${rows.length} planned assets to ${outputPath}`);
