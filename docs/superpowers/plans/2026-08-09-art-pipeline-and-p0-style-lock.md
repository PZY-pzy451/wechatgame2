# Art Pipeline and P0 Style Lock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the auditable art-production pipeline and generate the eight approved P0 style anchors before any runtime asset batch begins.

**Architecture:** `docs/requirements/002-art-asset-production-list-and-prompts.md` remains the canonical list. A Node validation tool materializes its 142 explicit IDs into a JSON ledger, validates files and status transitions, and prevents untracked images from entering Cocos. Built-in ImageGen produces one P0 board per call; source, review, and approved files remain separate.

**Tech Stack:** Node.js ES modules, Vitest, PowerShell, built-in ImageGen, local `view_image`, PNG/JPG review artifacts, Git.

## Global Constraints

- Cocos Creator version is 3.8.8; target canvas is 1280×720 landscape; WeChat Mini Game is first release platform.
- Use the approved Q-version 2D style: 2.5–3 heads, bold dark-brown outer outline, large color blocks, low texture noise, three-quarter top-down view.
- Reference imagery is for abstract form-language study only; do not copy characters, buildings, icons, text, or layout.
- Generate one distinct asset per built-in ImageGen call; use publication-quality output.
- Do not start character or monster animation until AD-001–008 are approved.
- Every output must have an asset ID, prompt, source path, approval state, rights state, and runtime destination.
- Do not overwrite approved sources; create versioned siblings.
- Use `apply_patch` for scripts and documentation edits.

---

### Task 1: Art ledger validator

**Files:**
- Create: `tools/art-ledger-core.mjs`
- Create: `tools/validate-art-ledger.mjs`
- Create: `tests/tools/ArtLedger.test.mjs`
- Modify: `package.json`

**Interfaces:**
- Consumes: JSON array with `id`, `package`, `prompt`, `status`, `rightsStatus`, `sourceFiles`, and `runtimeFiles`.
- Produces: `validateArtLedger(entries, requiredIds): string[]` and CLI exit code `0` only when the ledger is valid.

- [ ] **Step 1: Write failing ledger tests**

```js
import { describe, expect, it } from 'vitest';
import { validateArtLedger } from '../../tools/art-ledger-core.mjs';

const valid = {
  id: 'AD-001',
  package: 'A',
  prompt: 'four original frontier guardians on one scale line',
  status: 'planned',
  rightsStatus: 'original-generated',
  sourceFiles: [],
  runtimeFiles: [],
};

describe('art ledger', () => {
  it('rejects duplicate, missing, and unknown IDs', () => {
    const errors = validateArtLedger([valid, valid], ['AD-001', 'AD-002']);
    expect(errors).toContain('duplicate asset id: AD-001');
    expect(errors).toContain('missing required asset id: AD-002');
  });

  it('requires files before generated, approved, or integrated status', () => {
    expect(validateArtLedger([{ ...valid, status: 'approved' }], ['AD-001']))
      .toContain('approved asset has no source file: AD-001');
  });
});
```

- [ ] **Step 2: Run the focused test and verify failure**

Run: `npm test -- ArtLedger`

Expected: FAIL because `tools/art-ledger-core.mjs` does not exist.

- [ ] **Step 3: Implement the validator**

```js
const STATUSES = new Set(['planned', 'generated', 'approved', 'integrated', 'blocked']);
const RIGHTS = new Set(['original-generated', 'licensed', 'internal', 'blocked']);

export function validateArtLedger(entries, requiredIds) {
  const errors = [];
  const counts = new Map();
  for (const entry of entries) {
    counts.set(entry.id, (counts.get(entry.id) ?? 0) + 1);
    if (!STATUSES.has(entry.status)) errors.push(`invalid status: ${entry.id}`);
    if (!RIGHTS.has(entry.rightsStatus)) errors.push(`invalid rights status: ${entry.id}`);
    if (typeof entry.prompt !== 'string' || entry.prompt.trim() === '') errors.push(`missing prompt: ${entry.id}`);
    if (['generated', 'approved', 'integrated'].includes(entry.status) && entry.sourceFiles.length === 0) {
      errors.push(`${entry.status} asset has no source file: ${entry.id}`);
    }
    if (entry.status === 'integrated' && entry.runtimeFiles.length === 0) {
      errors.push(`integrated asset has no runtime file: ${entry.id}`);
    }
  }
  for (const [id, count] of counts) if (count > 1) errors.push(`duplicate asset id: ${id}`);
  for (const id of requiredIds) if (!counts.has(id)) errors.push(`missing required asset id: ${id}`);
  for (const id of counts.keys()) if (!requiredIds.includes(id)) errors.push(`unknown asset id: ${id}`);
  return errors.sort();
}
```

`tools/validate-art-ledger.mjs` must read `art_source/asset-ledger.json`, assert exactly 142 required IDs, print every error, and set `process.exitCode = 1` on error.

- [ ] **Step 4: Add and run the art validation script**

Add to `package.json`:

```json
"validate:art": "node tools/validate-art-ledger.mjs"
```

Run: `npm test -- ArtLedger`

Expected: PASS.

- [ ] **Step 5: Commit the validator**

```powershell
git add package.json tools/art-ledger-core.mjs tools/validate-art-ledger.mjs tests/tools/ArtLedger.test.mjs
git commit -m "build: add art asset ledger validation"
```

### Task 2: Seed the canonical 142-entry ledger and directories

**Files:**
- Create: `tools/seed-art-ledger.mjs`
- Create: `art_source/asset-ledger.json`
- Create: `art_source/README.md`
- Create: `art_source/references/rights-register/README.md`
- Create: `art_source/generated/.gitkeep`
- Create: `art_source/approved/.gitkeep`
- Test: `tests/tools/ArtLedger.test.mjs`

**Interfaces:**
- Consumes: Markdown asset tables from requirement 002.
- Produces: deterministic JSON entries sorted by asset ID; rerunning the seeder produces byte-identical output while all statuses remain `planned`.

- [ ] **Step 1: Add a failing extraction test**

```js
import { extractAssetRows } from '../../tools/art-ledger-core.mjs';
import { readFileSync } from 'node:fs';

it('extracts 142 unique explicit IDs from requirement 002', () => {
  const markdown = readFileSync('docs/requirements/002-art-asset-production-list-and-prompts.md', 'utf8');
  const rows = extractAssetRows(markdown);
  expect(rows).toHaveLength(142);
  expect(new Set(rows.map((row) => row.id)).size).toBe(142);
  expect(rows.some((row) => row.id === 'MON-BOSS-001')).toBe(true);
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- ArtLedger`

Expected: FAIL because `extractAssetRows` is not exported.

- [ ] **Step 3: Implement Markdown extraction and the seeder**

The extractor must use case-sensitive matching and accept only rows matching `| [A-Z][A-Z0-9_-]+ |`, ignore header `ID`, retain the final prompt cell, and derive package from the closest preceding `## N. X 包` heading. It must reject the mixed-case timing-table label `Boss`. The seeder writes this exact entry shape:

```json
{
  "id": "MON-BOSS-001",
  "package": "G",
  "prompt": "colossal original boundary-devouring beast...",
  "status": "planned",
  "rightsStatus": "original-generated",
  "sourceFiles": [],
  "runtimeFiles": [],
  "notes": []
}
```

- [ ] **Step 4: Seed and validate**

Run:

```powershell
node tools/seed-art-ledger.mjs
npm run validate:art
npm test -- ArtLedger
```

Expected: `142 assets valid` and PASS.

- [ ] **Step 5: Commit the ledger foundation**

```powershell
git add art_source tools/seed-art-ledger.mjs tools/art-ledger-core.mjs tests/tools/ArtLedger.test.mjs
git commit -m "chore: seed canonical art production ledger"
```

### Task 3: Generate AD-001–008 as separate P0 review boards

**Files:**
- Create: `art_source/generated/AD-001/source/AD-001_source_v001.png`
- Create: `art_source/generated/AD-002/source/AD-002_source_v001.png`
- Create: `art_source/generated/AD-003/source/AD-003_source_v001.png`
- Create: `art_source/generated/AD-004/source/AD-004_source_v001.png`
- Create: `art_source/generated/AD-005/source/AD-005_source_v001.png`
- Create: `art_source/generated/AD-006/source/AD-006_source_v001.png`
- Create: `art_source/generated/AD-007/source/AD-007_source_v001.png`
- Create: `art_source/generated/AD-008/source/AD-008_source_v001.png`
- Modify: `art_source/asset-ledger.json`

**Interfaces:**
- Consumes: STYLE-S0, NEG-S0, and the eight prompts below.
- Produces: eight project-local review boards with ledger status `generated`.

- [ ] **Step 1: Generate each board with one built-in ImageGen call**

Use this common prompt prefix and suffix on every call:

```text
Use case: stylized-concept
Asset type: production style-anchor board for a 1280x720 mobile PvPvE game
Style/medium: original Chinese-myth-inspired chibi 2D game art, 2.5 to 3 heads tall, bold dark-brown outer outline, thinner inner lines, clean large color blocks, low texture noise, limited cel shading, highly readable silhouette, playful but battle-ready, warm gold highlight reserved for late-game power, cohesive mobile game asset family, three-quarter top-down view, polished hand-drawn sprite art
Constraints: original designs only, no copied character or layout, no text, no numbers, no watermark, no signature
Avoid: photorealistic, realistic anatomy, 3D render, glossy plastic, anime screenshot, pixel art, watercolor bleed, thin outline, noisy background, muddy colors, tiny details, cropped body, extra limbs, inconsistent perspective
```

Append one exact primary request per call:

```text
AD-001: four original frontier guardian heroes standing on one scale line, blue-gold cloud warden, red-orange horned raider, amber-black mountain sentinel, violet-silver moon ranger, identical chibi proportions, clearly different silhouettes, front back left right turnaround information
AD-002: gameplay scale lineup from tiny squad soldier to hero, tower, core shrine, siege beast and colossal final boss, readable relative footprint
AD-003: four original faction identity kits using cloud-wing, broken-horn flame, square mountain shield and crescent ring motifs, distinct palettes, crest shapes and banner silhouettes, no real religious or national symbols
AD-004: early middle late progression lineup, dramatic silhouette and size growth, simple cloth and wood to armored formation and luminous fortified shrine
AD-005: stylized mobile game material swatches and applied samples, chunky wood grain, faceted stone, matte bronze, woven cloth, glowing spirit crystal, dark beast horn
AD-006: black silhouette lineup of horn-backed badger beast, broad-mouth lizard beast, spiked-tail hound beast, soul-sac ranged beast, slab-bearing siege beast, armored mountain elite and enormous boundary-devouring boss, each readable without color
AD-007: cohesive dark-navy and warm-gold mobile game UI kit, rounded heavy outlines, parchment cream cards, red threat state, purple spirit accent, resource icons and capacity silhouette, empty text areas
AD-008: complete 1280x720 top-down battlefield target mockup, four corner bases, crossing dirt roads, central golden boundary core, four chibi guardians, small armies, green and purple resources and purple monster wave, clean HUD safe zones
```

- [ ] **Step 2: Copy every returned image into the project immediately**

After each call, copy the newest generated file before issuing the next call:

```powershell
$artCodexRoot = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $env:USERPROFILE '.codex' }
$generated = Get-ChildItem -LiteralPath (Join-Path $artCodexRoot 'generated_images') -File -Recurse | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$assetId = 'AD-001'
$destination = "art_source/generated/$assetId/source/${assetId}_source_v001.png"
New-Item -ItemType Directory -Force -Path (Split-Path $destination) | Out-Null
Copy-Item -LiteralPath $generated.FullName -Destination $destination
```

Change only `$assetId` for AD-002 through AD-008.

- [ ] **Step 3: Inspect all eight images at original detail**

Use `view_image` on each file. Reject a board if it contains text/watermark, copied characters, inconsistent camera, extra limbs, unreadable silhouettes, or a style mismatch. Regenerate only the failed board as `v002`; never overwrite `v001`.

- [ ] **Step 4: Update ledger generation records**

Set each P0 entry to `generated`, append its exact source path, and store the final prompt verbatim. Run:

```powershell
npm run validate:art
git diff --check
```

Expected: `142 assets valid`; no whitespace errors.

- [ ] **Step 5: Commit the P0 candidates**

```powershell
git add art_source/generated art_source/asset-ledger.json
git commit -m "art: generate p0 style anchor candidates"
```

### Task 4: P0 approval gate

**Files:**
- Create: `docs/reviews/002-p0-art-style-lock.md`
- Modify: `art_source/asset-ledger.json`
- Create: `art_source/approved/AD-001/AD-001_approved_v001.png` through `art_source/approved/AD-008/AD-008_approved_v001.png`

**Interfaces:**
- Consumes: eight generated boards and user decisions.
- Produces: eight immutable approved anchors or a precise rejection list; no downstream animation can begin without all eight.

- [ ] **Step 1: Prepare a review matrix** with rows for proportion, camera, outline, palette, faction identity, monster silhouettes, growth readability, UI readability, originality, and rights status. Each cell is `pass` or an exact correction.

- [ ] **Step 2: Present the eight boards to the user** and request approval as one P0 set. Do not infer approval from silence.

- [ ] **Step 3: Apply only requested corrections** as a new version, re-run visual inspection, and update the review matrix.

- [ ] **Step 4: Copy approved versions and update the ledger**

Use `Copy-Item` without deleting source versions. Set status to `approved` and add the approved path to `sourceFiles`.

- [ ] **Step 5: Validate and commit style lock**

```powershell
npm run validate:art
git add art_source/approved art_source/asset-ledger.json docs/reviews/002-p0-art-style-lock.md
git commit -m "art: lock production style anchors"
```

Expected: all AD-001–008 entries are approved and the review document contains no unresolved correction.
