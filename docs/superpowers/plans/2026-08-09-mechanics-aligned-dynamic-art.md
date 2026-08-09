# Mechanics-Aligned Dynamic Art Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate, process, integrate, and verify production C/D/G/H/I art only for gameplay states proven by the P0 gameplay-truth plan.

**Architecture:** Generate one ledger asset per built-in ImageGen call using approved AD anchors and flat chroma backgrounds. Preserve sources, derive alpha PNG frames deterministically, register exact runtime contracts, and load them through the existing art bundle/manifest with per-entity fallback.

**Tech Stack:** Built-in ImageGen, Python 3/Pillow, Cocos Creator 3.8.8 SpriteFrames, JSON art manifest, Vitest and pytest validators.

## Global Constraints

- One distinct asset or variant per ImageGen call; do not use one `n` request for different assets.
- Preserve all generated sources and rejected versions; never overwrite approved files.
- Use the approved 2.5–3-head Q-style, dark outline, large matte blocks, and faction palette.
- Dynamic motion uses key poses and in-between frames; node translation alone is not an animation.
- Runtime assets must be copied into the workspace, alpha-validated, ledger-registered, and referenced by exact manifest frame names.
- Do not generate states that do not exist in the gameplay snapshot/action model.

---

### Task 1: Freeze runtime state-to-asset contracts

**Files:**
- Modify: `assets/art/runtime/manifests/art-manifest.json`
- Modify: `tests/domain/ArtManifest.test.ts`
- Modify: `art_source/asset-ledger.json`

- [ ] Add failing manifest tests requiring hero, squad, melee, ranged, siege, elite, and Boss action/facing coverage for the actions their snapshots can emit.
- [ ] Run `npm exec vitest -- run tests/domain/ArtManifest.test.ts` and verify missing-frame failure.
- [ ] Add exact animation definitions and source prompts without claiming the frames are integrated.
- [ ] Run `npm run validate:art` and commit with `git commit -m "art: lock dynamic runtime contracts"`.

### Task 2: Generate and integrate the blue hero master

**Files:**
- Add: `art_source/generated/HERO-BLUE-001/`
- Add: `art_source/approved/HERO-BLUE-001/`
- Add: `assets/art/runtime/heroes/`

- [ ] Read the approved AD-001/004 anchor images and label them as style references, not edit targets.
- [ ] Generate one asset call for each required pose group: idle, move, attack, hurt, defeat/respawn, active skill, retreat.
- [ ] Inspect every result; reject inconsistent proportions, facing, weapons, grid dividers, shadows, text, or non-flat key backgrounds.
- [ ] Remove chroma with `tools/art/process_art.py`, slice exact frames, validate alpha, and register ledger contracts.
- [ ] Run `npm run test:art-tools && npm run validate:art-runtime && npm run build:cocos:web`.
- [ ] Commit with `git commit -m "art: integrate blue hero animation master"`.

### Task 3: Derive faction heroes and three-tier equipment/body silhouettes

- [ ] Generate red, amber, and violet hero identity masters in separate calls using AD-001 faction anchors.
- [ ] Generate equipment and body tier overlays in separate calls; keep body, weapon, carried cargo, faction mark, and VFX as composable layers.
- [ ] Process, validate, register, build, and visually inspect all four factions.
- [ ] Commit with `git commit -m "art: integrate faction heroes and growth silhouettes"`.

### Task 4: Generate and integrate three-tier aggregated squads

- [ ] Generate 2-person weak-start, 6-person tier-one, 12-person tier-two, and 20-person tier-three formation masters as distinct calls.
- [ ] Generate idle, move, attack, hurt, rally, and defeat key-pose groups for the 6/12/20 runtime tiers.
- [ ] Preserve a single aggregate action clock; do not create independent AI contracts for visual soldiers.
- [ ] Process and register the D package, run manifest tests/types/build, and commit with `git commit -m "art: integrate progressive squad formations"`.

### Task 5: Generate and integrate the complete same-style monster tide

- [ ] Generate separate identity masters for melee 1–3, ranged, siege, elite, and Boss.
- [ ] For each runtime archetype generate idle, move, attack, hurt, and defeat pose groups; add elite charge and Boss quake anticipation/impact.
- [ ] Enforce purple/dark-red tide identity, distinct silhouettes, readable attack anticipation, and no copied mythological/religious symbol.
- [ ] Process/register all G package frames, run full manifest frame validation, stress test, and Web build.
- [ ] Commit with `git commit -m "art: integrate progressive monster tide animations"`.

### Task 6: Integrate mechanics-bound UI and VFX

- [ ] Generate only the required H/I assets: route tier badge, world drop, pickup priority, center capture/contest, wave direction, construction complete/upgrade, active skill cooldown, retreat charge, core damage/destruction.
- [ ] Bind every VFX to a structured event or snapshot state with bounded pooled lifetime.
- [ ] Verify reduced-motion alternatives preserve end state, shape, and target.
- [ ] Run tests/types/build and commit with `git commit -m "art: integrate gameplay-bound UI and VFX"`.

### Task 7: Final art, platform, and manual QA gate

- [ ] Run `npm test`, art tools, both validators, both typechecks, stress tests, Web, WeChat 2p, and WeChat 4p builds.
- [ ] Produce contact sheets for all approved dynamic packages and check silhouette, faction, early/mid/late, alpha, frame order, and atlas dimensions.
- [ ] Record pending low-device 30 FPS, grayscale, touch-safe-area, and 5-player comprehension checks without marking them complete.
- [ ] Update `docs/progress.md`, daily memory, art ledger, and a numbered QA review.
- [ ] Commit with `git commit -m "docs: verify mechanics-aligned art rollout"`.
