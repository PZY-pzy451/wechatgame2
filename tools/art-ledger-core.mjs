const STATUSES = new Set(['planned', 'generated', 'approved', 'integrated', 'blocked']);
const RIGHTS = new Set(['original-generated', 'licensed', 'internal', 'blocked']);

export function extractAssetRows(markdown) {
  const rows = [];
  let currentPackage = null;

  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith('## ')) {
      const heading = line.match(/^## \d+\. ([A-Z]) 包(?:：|$)/);
      currentPackage = heading?.[1] ?? null;
      continue;
    }

    if (currentPackage === null) continue;
    const idMatch = line.match(/^\| ([A-Z][A-Z0-9_-]+) \|/);
    if (idMatch === null || idMatch[1] === 'ID') continue;

    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    rows.push({
      id: idMatch[1],
      package: currentPackage,
      prompt: cells.at(-1) ?? '',
    });
  }

  return rows;
}

export function createSeedLedger(rows) {
  return [...rows]
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((row) => ({
      id: row.id,
      package: row.package,
      prompt: row.prompt,
      status: 'planned',
      rightsStatus: 'original-generated',
      sourceFiles: [],
      runtimeFiles: [],
      notes: [],
    }));
}

export function validateArtLedger(entries, requiredIds, options = {}) {
  const errors = [];
  const counts = new Map();
  const projectRoot = typeof options.projectRoot === 'string'
    ? resolve(options.projectRoot)
    : null;
  const pathExists = typeof options.pathExists === 'function'
    ? options.pathExists
    : null;

  for (const entry of entries) {
    counts.set(entry.id, (counts.get(entry.id) ?? 0) + 1);
    if (!STATUSES.has(entry.status)) errors.push(`invalid status: ${entry.id}`);
    if (!RIGHTS.has(entry.rightsStatus)) errors.push(`invalid rights status: ${entry.id}`);
    if (typeof entry.prompt !== 'string' || entry.prompt.trim() === '') {
      errors.push(`missing prompt: ${entry.id}`);
    }
    if (['generated', 'approved', 'integrated'].includes(entry.status) && entry.sourceFiles.length === 0) {
      errors.push(`${entry.status} asset has no source file: ${entry.id}`);
    }
    if (projectRoot !== null && pathExists !== null && ['generated', 'approved', 'integrated'].includes(entry.status)) {
      for (const sourceFile of entry.sourceFiles) {
        const resolvedSource = resolve(projectRoot, sourceFile);
        const relativeSource = relative(projectRoot, resolvedSource);
        if (
          relativeSource === '..'
          || relativeSource.startsWith(`..${sep}`)
          || isAbsolute(relativeSource)
        ) {
          errors.push(`${entry.status} asset source file escapes project root: ${entry.id}: ${sourceFile}`);
        } else if (!pathExists(resolvedSource)) {
          errors.push(`${entry.status} asset source file does not exist: ${entry.id}: ${sourceFile}`);
        }
      }
    }
    if (entry.status === 'integrated' && entry.runtimeFiles.length === 0) {
      errors.push(`integrated asset has no runtime file: ${entry.id}`);
    }
  }

  for (const [id, count] of counts) {
    if (count > 1) errors.push(`duplicate asset id: ${id}`);
  }
  for (const id of requiredIds) {
    if (!counts.has(id)) errors.push(`missing required asset id: ${id}`);
  }
  for (const id of counts.keys()) {
    if (!requiredIds.includes(id)) errors.push(`unknown asset id: ${id}`);
  }

  return errors.sort();
}
import { isAbsolute, relative, resolve, sep } from 'node:path';
