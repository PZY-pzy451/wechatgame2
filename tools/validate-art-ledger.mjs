import { readFileSync } from 'node:fs';
import { validateArtLedger } from './art-ledger-core.mjs';

const requirementPath = 'docs/requirements/002-art-asset-production-list-and-prompts.md';
const ledgerPath = 'art_source/asset-ledger.json';

try {
  const requirement = readFileSync(requirementPath, 'utf8');
  const requiredIds = Array.from(requirement.matchAll(/^\| ([A-Z][A-Z0-9_-]+) \|/gm), (match) => match[1])
    .filter((id) => id !== 'ID');

  if (requiredIds.length !== 142 || new Set(requiredIds).size !== 142) {
    throw new Error(`canonical requirement must contain 142 unique asset IDs, found ${requiredIds.length}`);
  }

  const entries = JSON.parse(readFileSync(ledgerPath, 'utf8'));
  if (!Array.isArray(entries)) throw new Error('art ledger root must be an array');

  const errors = validateArtLedger(entries, requiredIds);
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log(`${entries.length} assets valid`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
