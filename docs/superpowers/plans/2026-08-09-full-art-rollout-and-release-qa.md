# Full Art Rollout and Release QA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce, approve, import, and verify every remaining visual/audio/release asset in the canonical ledger, with special frame-by-frame quality gates for heroes, squads, and all seven monster identities.

**Architecture:** The approved P0 boards are the only visual anchors. Each ledger row supplies the asset-specific prompt; the production runner assembles STYLE-S0 + category technical suffix + row prompt + NEG-S0. Opaque sprites use built-in ImageGen chroma-key sources followed by deterministic local alpha processing. Approved runtime exports enter the `art` Cocos Asset Bundle and manifest; each package is integrated and committed before the next package begins.

**Tech Stack:** Built-in ImageGen, Python/Pillow local processing, PowerShell, Cocos Creator 3.8.8 Asset Bundle and Auto Atlas, TypeScript/Vitest, browser QA, WeChat builds.

## Global Constraints

- Execute after P0 style lock, runtime sprite foundation, and resource feedback contracts are complete.
- Produce all 142 explicit ledger IDs and every state/direction/action implied by each ID in requirement 002.
- Generate distinct assets with distinct built-in ImageGen calls; never request one uncontrolled sheet as the final animation.
- Preserve approved identity anchors across every frame and direction.
- Use four-direction finite-frame animation; no static-image translation as final movement.
- Keep source, approved, runtime, and discarded versions separate; never overwrite approved files.
- Runtime text stays in Cocos Label; generated UI art contains no baked words or numbers.
- Use object pooling, 2048×2048 preferred atlas limit, and a separate Boss atlas.
- If chroma-key removal cannot preserve fur/smoke/translucency, stop and request authorization before any API-key/native-transparency fallback.
- Assets with unclear rights remain `blocked` and cannot enter runtime or marketing packages.

---

### Task 1: Deterministic image post-processing and QA tooling

**Files:**
- Create: `tools/art/process_art.py`
- Create: `tools/art/validate_runtime_art.py`
- Create: `tests/tools/test_process_art.py`
- Modify: `package.json`

**Interfaces:**
- `process_art.py chroma --input SOURCE --output PNG --key-mode border --contract 0|1` delegates to the installed ImageGen removal helper, then verifies RGBA.
- `process_art.py frames --input SHEET --output-dir DIR --columns N --rows N --cell-width N --cell-height N` performs deterministic slicing only after a sheet is approved.
- `validate_runtime_art.py --ledger art_source/asset-ledger.json --runtime assets/art/runtime` validates dimensions, alpha corners, file existence, naming, and integrated ledger entries.

- [ ] **Step 1: Write failing Pillow tests**

```py
from pathlib import Path
from PIL import Image
from tools.art.process_art import validate_alpha_corners, slice_frames

def test_alpha_corners_and_exact_frame_count(tmp_path: Path):
    image = Image.new('RGBA', (128, 64), (0, 0, 0, 0))
    image.putpixel((64, 32), (255, 0, 0, 255))
    source = tmp_path / 'sheet.png'
    image.save(source)
    assert validate_alpha_corners(source) == []
    outputs = slice_frames(source, tmp_path / 'frames', 2, 1, 64, 64)
    assert len(outputs) == 2
    assert all(path.exists() for path in outputs)
```

- [ ] **Step 2: Run and verify failure**

Run: `python -m pytest tests/tools/test_process_art.py -q`

Expected: FAIL because `tools.art.process_art` does not exist.

- [ ] **Step 3: Implement processing**

Use Pillow without resampling for slicing. Alpha validation checks image mode `RGBA`, all four corner alpha values `0`, non-transparent bounding box, expected dimensions, and no opaque pixel touching the outermost border.

- [ ] **Step 4: Add validation scripts**

Add to `package.json`:

```json
"validate:art-runtime": "python tools/art/validate_runtime_art.py --ledger art_source/asset-ledger.json --runtime assets/art/runtime"
```

- [ ] **Step 5: Run and commit**

```powershell
python -m pytest tests/tools/test_process_art.py -q
npm run validate:art
git add tools/art tests/tools/test_process_art.py package.json
git commit -m "build: add deterministic art processing tools"
```

### Task 2: World, environment, buildings, and resources (Packages B, E, F)

**Files:**
- Create: `art_source/generated/` with one `source/` child under every B/E/F ledger-ID directory
- Create: `art_source/approved/` with one directory for every approved B/E/F ledger ID
- Create: `assets/art/runtime/environment/*`
- Create: `assets/art/runtime/buildings/*`
- Modify: `art_source/asset-ledger.json`
- Modify: `assets/art/runtime/manifests/art-manifest.json`

**Interfaces:**
- Consumes ledger packages `B`, `E`, and `F`, approved AD-002/004/005/008.
- Produces all world, building, resource node, drop, token, cart, construction, damage, and ruin states.

- [ ] **Step 1: Generate Package B assets** one ledger ID per built-in ImageGen call. Use TECH-OBJECT and no chroma background for the full ground board; use flat chroma background for isolated roads, rocks, vegetation, gates, pads, center, respawn, territory, overlays, and shadows.

- [ ] **Step 2: Generate Package E assets** with all three tiers shown first as one review progression board per building ID, then regenerate each approved tier as an isolated runtime source. Building upgrades must add silhouette, level, flag/wall/core volume—not recolor only.

- [ ] **Step 3: Generate Package F assets** with full/medium/low/empty resource states and empty/half/full cargo states. Material uses magenta key; soul/cart can use green key unless green appears in cargo.

- [ ] **Step 4: Remove keys and validate every isolated sprite**

```powershell
python tools/art/process_art.py chroma --input art_source/generated/RES-SOUL-001/source/RES-SOUL-001_full_v001.png --output art_source/approved/RES-SOUL-001/RES-SOUL-001_full_v001.png --key-mode border --contract 0
python tools/art/validate_runtime_art.py --ledger art_source/asset-ledger.json --runtime assets/art/runtime
```

Run the same command with the actual source/output path for every state; use `--contract 1` only after an edge-fringe failure is visually confirmed.

- [ ] **Step 5: Import approved files and update manifest/ledger**. Configure environment, building, and resource Auto Atlas groups with 2-pixel padding/extrusion and preferred 2048×2048 maximum.

- [ ] **Step 6: Visual regression review** in a two-player and four-player battlefield. Reject perspective mismatch, black/white alpha fringe, illegible depletion, or a building stage that reads as recolor only.

- [ ] **Step 7: Validate and commit**

```powershell
npm run validate:art
npm run validate:art-runtime
npm run typecheck:cocos
npm run build:cocos:web
git add art_source assets/art
git commit -m "art: integrate world building and resource packages"
```

### Task 3: Four heroes, growth layers, and squads (Packages C, D)

**Files:**
- Create: `art_source/animation/` trees for HERO-BLUE/RED/AMBER/VIOLET, GEAR-WEAPON-001/002/003/004, and SQUAD-001/002/003/004; each tree uses action then down/left/right/up directories
- Create: `assets/art/runtime/characters/*`
- Modify: `art_source/asset-ledger.json`
- Modify: `assets/art/runtime/manifests/art-manifest.json`
- Create: `docs/reviews/004-character-animation-qa.md`

**Interfaces:**
- Consumes AD-001/003/004/005 and the body/weapon/bag/faction definitions in 002.
- Produces four heroes × three body tiers, four weapon tiers, carrying/aura/faction layers, and four squad roles with four-direction actions.

- [ ] **Step 1: Approve identity anchors** for each hero and squad: front/back/left/right, palette, foot point, body height, weapon grip, bag attachment, and faction overlay. Record pixel coordinates in the review document.

- [ ] **Step 2: Generate key poses per action and direction**. Every call includes the approved identity image as the sole identity reference and requests exactly one pose: idle extreme, contact, passing, lift, anticipation, committed strike, contact, follow-through, recovery, hurt extreme, defeat extreme, or respawn extreme.

- [ ] **Step 3: Review key poses before in-betweens**. Reject identity drift, random garment changes, changed weapon length, changed light direction, foot-point movement, or an attack without a readable anticipation.

- [ ] **Step 4: Generate only required in-between frames** after key poses pass. Preserve action counts from requirement 002: hero `4/6/6/3/6/6`, squad `4/6/5/2/4` per direction.

- [ ] **Step 5: Assemble and preview animations** with fixed canvas sizes and anchors. Review 0.5×, 1×, and 2× playback; contact feet may move at most 1% of frame width.

- [ ] **Step 6: Export body, weapon, bag, faction, and VFX layers separately** with identical canvas and anchor. Verify every layer remains aligned when combined.

- [ ] **Step 7: Integrate atlases and manifest**. Character body/weapon overlays must resolve by the same `action/facing/frameIndex`. Squads retain pool-based formation presentation.

- [ ] **Step 8: Validate and commit**

```powershell
npm run validate:art
npm run validate:art-runtime
npm test -- AnimationFrameResolver PresentationState
npm run typecheck:cocos
npm run build:cocos:web
git add art_source assets/art docs/reviews/004-character-animation-qa.md
git commit -m "art: integrate heroes growth layers and squads"
```

### Task 4: Seven monster identities and frame-by-frame animation (Package G)

**Files:**
- Create: `art_source/animation/` trees for MON-MELEE-001/002/003, MON-RANGED-001, MON-SIEGE-001, MON-ELITE-001, and MON-BOSS-001; each tree uses action then down/left/right/up directories
- Create: `assets/art/runtime/monsters/*`
- Modify: `art_source/asset-ledger.json`
- Modify: `assets/art/runtime/manifests/art-manifest.json`
- Create: `docs/reviews/005-monster-animation-qa.md`

**Interfaces:**
- Produces approved runtime sets for MON-MELEE-001/002/003, MON-RANGED-001, MON-SIEGE-001, MON-ELITE-001, MON-BOSS-001 and all G add-ons.

- [ ] **Step 1: Lock one four-view identity board per monster** against AD-006. The three small melee beasts share collision footprint and timings but retain different outline anatomy.

- [ ] **Step 2: Generate ordinary monster key poses** using these exact motion signatures:

```text
MON-MELEE-001: compressed crouch -> horn-led leap -> bite contact -> rear-leg follow-through -> settle
MON-MELEE-002: low contact -> lateral spine twist -> opposite passing pose -> tail counter-swing -> low contact
MON-MELEE-003: high-shoulder contact -> elastic airborne pose -> opposite contact -> spike-tail overlap
MON-RANGED-001: soul-sac inhale -> nozzle aim -> sac compression and orb release -> recoil -> refill
MON-SIEGE-001: heavy heel contact -> slab lag -> head-lowered commitment -> broad ram impact -> slab overshoot -> recover
MON-ELITE-001: hoof scrape -> horn-line telegraph -> stretched charge -> impact compression -> armor settle
```

- [ ] **Step 3: Generate Boss key poses** for idle, move, attack, quake, hurt, dissolve, and intro. Quake must have a readable wind-up, ground target center, peak impact, debris decay, and recovery; Boss body stays inside the 512×512 cell.

- [ ] **Step 4: Generate in-betweens only after key-pose review**. Use counts from design: ordinary `4/6/6/3/5`, elite/siege `4/6/8/3/6`, Boss `6/8/8/12/4/12` plus 16-frame intro effect.

- [ ] **Step 5: Generate attack add-ons** MON-PROJ-001, MON-SIEGE-HIT-001, MON-ELITE-CHARGE-001, MON-BOSS-INTRO-001, MON-BOSS-QUAKE-001/002, MON-DISSOLVE-001. Verify telegraph center matches damage center.

- [ ] **Step 6: Run flipbook and silhouette QA**. Record pass/fail for identity, foot slip, weight shift, anticipation, impact sync, overlap, loop closure, alpha edge, and low-quality reduced-frame fallback.

- [ ] **Step 7: Integrate monster atlases** with Boss isolated from ordinary monsters. Verify all active monster nodes reuse existing pools and melee variant selection is deterministic.

- [ ] **Step 8: Validate and commit**

```powershell
npm run validate:art
npm run validate:art-runtime
npm test -- MonsterWave AnimationFrameResolver
npm run typecheck:cocos
npm run build:cocos:web
git add art_source assets/art docs/reviews/005-monster-animation-qa.md
git commit -m "art: integrate complete animated monster tide"
```

### Task 5: System VFX and UI/UX art (Packages H, I)

**Files:**
- Create: `art_source/generated/VFX-*/source/*`
- Create: `art_source/generated/UI-*/source/*`
- Create: `art_source/generated/ICON-*/source/*`
- Create: `assets/art/runtime/vfx/*`
- Create: `assets/art/runtime/ui/*`
- Modify: `art_source/asset-ledger.json`
- Modify: `assets/art/runtime/manifests/art-manifest.json`
- Create: `docs/reviews/006-ui-vfx-art-qa.md`

**Interfaces:**
- Produces all H/I frames and UI states without baked text.
- Integrates event-driven VFX through `VisualEventBridge` and HUD art through `BattleHud`.

- [ ] **Step 1: Generate H by event priority**: collect/deposit/build, melee/squad/tower hit, player defeat/respawn, wave warning/spawn, growth, core states, center claim, territory expand, final collapse, result, interaction/progress rings, damage bottom art, offscreen danger.

- [ ] **Step 2: Check feedback hierarchy**. Only one dominant channel may fire for build complete, Boss quake, core destruction, or match result. VFX cannot cover actor feet, danger telegraph, core HP, or growth choices.

- [ ] **Step 3: Generate I components and icons**. Every button/panel state has empty text area; all icons pass 32-pixel silhouette review; color-coded states also change border/shape/icon.

- [ ] **Step 4: Configure nine-slice borders** in Cocos for panels/buttons and disable raycast/event handling on decorative nodes.

- [ ] **Step 5: Validate 1280×720 safe zones, touch targets, gray scale, reduced motion, and longest localized strings**.

- [ ] **Step 6: Build and commit**

```powershell
npm run validate:art
npm run validate:art-runtime
npm run typecheck:cocos
npm run build:cocos:web
git add art_source assets/art docs/reviews/006-ui-vfx-art-qa.md
git commit -m "art: integrate system vfx and game ui package"
```

### Task 6: Audio/tactile and marketing masters (Packages J, K)

**Files:**
- Create: `art_source/audio/*`
- Create: `assets/art/runtime/audio/*`
- Create: `art_source/generated/MKT-*/source/*`
- Create: `art_source/approved/MKT-*/*`
- Create: `assets/art/runtime/marketing/*`
- Modify: `art_source/asset-ledger.json`
- Create: `docs/reviews/007-audio-marketing-rights-qa.md`

**Interfaces:**
- Produces the seven BGM cues, three ambience layers, 48 SFX, eight haptic events, and eight K masters defined in 002.
- Uses the `game-audio` skill when this task begins; visual K assets continue through built-in ImageGen.

- [ ] **Step 1: Produce and verify J** one cue at a time. Store source, loop/edit master, runtime compressed export, loudness/loop notes, generator/license, and in-game event mapping. No borrowed ritual melody or casino-style reward sound.

- [ ] **Step 2: Implement concurrency/priority limits** so squad impacts, resource tokens, and monster crowds cannot start one sound per visual node. Verify muting music, SFX, or haptics never hides required game-state information.

- [ ] **Step 3: Generate K masters** only after runtime art is approved. Logo text uses authorized font/manual lettering; ImageGen creates only the no-text emblem. Screenshots use real builds and do not show unimplemented features.

- [ ] **Step 4: Complete rights ledger review** for every reference, font, model, prompt, source, audio, and marketing output. Any blocked row stays outside shipping directories.

- [ ] **Step 5: Validate and commit**

```powershell
npm run validate:art
git add art_source assets/art docs/reviews/007-audio-marketing-rights-qa.md
git commit -m "art: complete audio tactile and marketing packages"
```

### Task 7: Full replacement, performance, and release acceptance

**Files:**
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Modify: `docs/performance-checklist.md`
- Modify: `docs/playtest-script.md`
- Modify: `docs/progress.md`
- Create: `docs/reviews/008-final-art-release-qa.md`

**Interfaces:**
- Produces `artMode: 'full'` for every object appearing in a complete two-player/four-player match.
- Keeps `?graybox=1` fallback for diagnostics.

- [ ] **Step 1: Add a missing-art QA assertion** that records every fallback asset ID during autoplay. A full-art run passes only when the set is empty.

- [ ] **Step 2: Run full automated verification**

```powershell
npm run validate:art
npm run validate:art-runtime
npm test
npm run test:stress
npm run typecheck:domain
npm run typecheck:cocos
npm run build:cocos:web
npm run build:cocos:wechat
npm run build:cocos:wechat4
```

Expected: all commands exit 0; stress bounds remain `<=64` monsters for two-side and `<=80` for four-side.

- [ ] **Step 3: Browser acceptance** captures opening, collection, half/full carry, deposit, build completion, threat 3, growth choice, threat 7 Boss, core destruction, final result, and graybox fallback for both player counts. Console/network errors must be zero.

- [ ] **Step 4: WeChat target-device acceptance** runs 15 minutes on low quality: stable 30 FPS, bounded memory, bounded node/listener counts, correct touch safe area, and successful background/foreground restoration.

- [ ] **Step 5: Human readability acceptance** requires at least four of five new players to identify threat countdown, automatic interaction, ally/enemy, material purpose, soul purpose, early/mid/late growth, and core-elimination rule without routine explanatory text.

- [ ] **Step 6: Request code/art review** using `superpowers:requesting-code-review`, fix all blocking findings, rerun the complete command set, and record exact evidence.

- [ ] **Step 7: Final commit**

```powershell
git add assets art_source docs
git commit -m "feat: complete production art rollout"
```

Completion requires: 142 ledger IDs validated, no unresolved rights blocks in shipping scope, no fallback IDs in full-art runs, real frame animation for all moving units, complete resource feedback chain, and passing Web/WeChat acceptance.
