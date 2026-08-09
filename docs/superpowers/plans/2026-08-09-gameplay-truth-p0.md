# Gameplay Truth P0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every growth, building, PvP loot, monster role, and center-control promise produce a real, testable match-state consequence before dynamic art production continues.

**Architecture:** Add small pure domain modules for growth effects, concurrent construction, shared collection, world drops, and center control. `LocalMatchSimulation` consumes those modules and exposes immutable snapshots; Cocos presenters only map snapshots to pooled visuals. Existing graybox fallbacks remain active whenever a sprite frame is absent.

**Tech Stack:** Cocos Creator 3.8.8, TypeScript, Vitest 4.1.10, Python/Pillow art tooling, JSON runtime art manifest.

## Global Constraints

- Keep automatic collection, deposit, construction, and combat; do not add click-to-collect or drag-to-build.
- Hero defeat respawns; only core destruction eliminates a team.
- Growth routes are exactly equipment, body, army, economy, and territory.
- All core rules stay Cocos-free and testable under `tsconfig.test.json`.
- Repeated drops, monsters, squad sprites, and feedback nodes use pools.
- Missing production art falls back per entity without stopping the match.

---

### Task 1: Close the B/E/F static art checkpoint

**Files:**
- Modify: `assets/art/runtime/manifests/art-manifest.json`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Create: `assets/scripts/presentation/art/PooledStaticSprite.ts`
- Create: `assets/scripts/presentation/art/StaticWorldPresenter.ts`
- Create: `assets/scripts/domain/StaticWorldPresentation.ts`
- Test: `tests/domain/StaticWorldPresentation.test.ts`
- Test: `tests/tools/test_validate_runtime_art.py`

**Interfaces:**
- Consumes: `RuntimeArtCatalog.getStaticFrame(assetId, stateIndex)` and immutable match snapshots.
- Produces: pooled ground, core, base pad, resource, and building sprites plus per-object graybox fallback sets.

- [ ] **Step 1: Verify the existing targeted tests**

Run: `npm exec vitest -- run tests/domain/StaticWorldPresentation.test.ts tests/domain/ArtManifest.test.ts && npm run test:art-tools`

Expected: all targeted tests pass.

- [ ] **Step 2: Verify runtime contracts and Creator types**

Run: `npm run validate:art && npm run validate:art-runtime && npm run typecheck:cocos`

Expected: 142 ledger entries valid, integrated static manifest frames present, and zero TypeScript errors.

- [ ] **Step 3: Build the Web package**

Run: `npm run build:cocos:web`

Expected: `build/web-mobile/index.html` exists and the command exits 0.

- [ ] **Step 4: Commit the self-contained checkpoint**

```powershell
git add art_source/approved art_source/generated art_source/asset-ledger.json assets/art/runtime assets/scripts/domain/StaticWorldPresentation.ts* assets/scripts/presentation/BattleView.ts assets/scripts/presentation/Boot.ts assets/scripts/presentation/art package.json tests/domain/ArtManifest.test.ts tests/domain/StaticWorldPresentation.test.ts tests/tools tools/art
git commit -m "art: integrate world building and resource packages"
```

### Task 2: Replace unreachable five-level growth with three truthful tiers

**Files:**
- Modify: `assets/scripts/domain/GrowthRules.ts`
- Modify: `tests/domain/GrowthRules.test.ts`

**Interfaces:**
- Produces: `GrowthState.mainRoute`, `maxHpMultiplier`, `cleaveTargets`, `damageReduction`, `shockwaveRadius`, `squadDamagePerSecond`, `squadEliteMultiplier`, `defeatDropRate`, `buildTransferMultiplier`, `coreDamageReduction`, and `coreRepairPerSecond`.
- Preserves: `rollUpgradeChoices(seed, state)` and `applyGrowthChoice(state, choice)`.

- [ ] **Step 1: Write failing tests for three-tier reachability and main-route guarantee**

Add literal assertions:

```ts
expect(applyGrowthChoice(createGrowthState(), equipmentOne).mainRoute).toBe('equipment');
expect(rollUpgradeChoices(9, levelOneEquipment).map((choice) => choice.route)).toContain('equipment');
expect(() => applyGrowthChoice(levelThreeEquipment, staleLevelFour)).toThrow();
```

Run: `npm exec vitest -- run tests/domain/GrowthRules.test.ts`

Expected: FAIL because `mainRoute` is absent and level four is still allowed.

- [ ] **Step 2: Implement the three-tier contract**

Set `MAX_LEVEL = 3`, `BODY_SCALES = [1, 1.15, 1.32, 1.55]`, and `SQUAD_VISUAL_COUNTS = [2, 6, 12, 20]`. Guarantee the unfinished `mainRoute` as the first eligible option before seeded shuffling of other routes.

- [ ] **Step 3: Write failing tests for every route's real state effects**

Use hand-derived tier-three expectations: equipment has `cleaveTargets: 2`; body has positive reduction and shockwave; army has `armyCap: 20` and positive DPS; economy has `carryCapacity: 180`, lower drop rate, and faster build transfer; territory has `buildSlots: 3`, core reduction, repair, and `baseTier: 3`.

Run: `npm exec vitest -- run tests/domain/GrowthRules.test.ts`

Expected: FAIL on missing fields.

- [ ] **Step 4: Implement minimal route effects and keep tests green**

Run: `npm exec vitest -- run tests/domain/GrowthRules.test.ts && npm run typecheck:domain`

Expected: all growth tests and domain typecheck pass.

- [ ] **Step 5: Commit**

```powershell
git add assets/scripts/domain/GrowthRules.ts tests/domain/GrowthRules.test.ts
git commit -m "feat: make three-tier growth effects truthful"
```

### Task 3: Apply growth effects to live player and squad combat state

**Files:**
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Consumes: the Task 2 `GrowthState` fields.
- Produces: live capacity/HP synchronization, cleave target count, damage reduction, shockwave damage, and aggregate squad damage.

- [ ] **Step 1: Write failing integration tests**

Create deterministic tests asserting that economy choice changes `snapshot.players.blue.carried.capacity`, body choice increases `maxHp`, army choice reduces nearby monster HP over time, and equipment tier two can damage two nearby monsters in one attack window.

Run: `npm exec vitest -- run tests/domain/LocalMatchSimulation.test.ts`

Expected: FAIL because growth fields are currently presentation-only or unused.

- [ ] **Step 2: Implement `applyChosenGrowthToPlayer`**

After `applyGrowthChoice`, synchronize capacity and max HP while preserving current missing-health amount. Apply damage reduction in PvP damage, use `cleaveTargets` when selecting monsters, and apply one aggregate squad attack per player rather than per visual soldier.

- [ ] **Step 3: Implement deterministic body shockwave**

On a successful automatic attack, damage/hurt other hostile targets within `shockwaveRadius`; do not use a random proc.

- [ ] **Step 4: Verify**

Run: `npm exec vitest -- run tests/domain/LocalMatchSimulation.test.ts tests/domain/GrowthRules.test.ts && npm run typecheck:domain && npm run typecheck:cocos`

Expected: all pass.

- [ ] **Step 5: Commit**

```powershell
git add assets/scripts/simulation/LocalMatchSimulation.ts tests/domain/LocalMatchSimulation.test.ts
git commit -m "feat: apply growth to live combat and carrying"
```

### Task 4: Run automatic construction in parallel and make every building functional

**Files:**
- Create: `assets/scripts/domain/BuildingEffects.ts`
- Create: `tests/domain/BuildingEffects.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Produces: `selectActiveSites(sites, buildSlots)`, `maximumBuildingLevel(waveNumber)`, and `deriveBuildingEffects(sites)`.
- `deriveBuildingEffects` returns tower DPS, squad DPS bonus, deposit-radius bonus, and core-damage reduction.

- [ ] **Step 1: Write failing pure tests**

Assert that two slots select tower and barracks concurrently, three slots include the marker, wave 2 permits level 2, wave 4 permits level 3, and levelled barracks/marker return non-zero effects.

Run: `npm exec vitest -- run tests/domain/BuildingEffects.test.ts`

Expected: FAIL because the module does not exist.

- [ ] **Step 2: Implement the pure selectors and effects**

Use stable building order `tower`, `barracks`, `territoryMarker`. Set maximum level to `min(3, ceil((waveNumber + 1) / 2))`. Return tower DPS `8 * level`, barracks squad bonus `3 * level`, marker deposit bonus `20 * level`, and marker core reduction `0.04 * level`.

- [ ] **Step 3: Write failing simulation tests**

Assert that two sites receive funding in the same update window, marker waits when only two slots are available, territory tier two enables it, completed barracks increases squad damage, and completed marker expands deposit range.

Run: `npm exec vitest -- run tests/domain/LocalMatchSimulation.test.ts`

Expected: FAIL against sequential `find(...)` construction.

- [ ] **Step 4: Implement parallel funding and automatic upgrades**

For each active site, transfer at `24 * growth.buildTransferMultiplier` per second. When a completed building is below the wave maximum, call `beginUpgrade` with base cost multiplied by `1.6` for level two or `2.2` for level three and build time multiplied by `1.25` or `1.5`.

- [ ] **Step 5: Integrate building effects and verify**

Run: `npm exec vitest -- run tests/domain/BuildingEffects.test.ts tests/domain/LocalMatchSimulation.test.ts && npm run typecheck:domain && npm run typecheck:cocos`

Expected: all pass.

- [ ] **Step 6: Commit**

```powershell
git add assets/scripts/domain/BuildingEffects.ts assets/scripts/simulation/LocalMatchSimulation.ts tests/domain/BuildingEffects.test.ts tests/domain/LocalMatchSimulation.test.ts
git commit -m "feat: make automatic construction parallel and functional"
```

### Task 5: Add fair shared collection and real PvP world drops

**Files:**
- Create: `assets/scripts/domain/SharedCollection.ts`
- Create: `assets/scripts/domain/WorldDropRules.ts`
- Create: `tests/domain/SharedCollection.test.ts`
- Create: `tests/domain/WorldDropRules.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Produces: `allocateSharedCollection(available, claims)` with deterministic proportional allocations.
- Produces: `createWorldDrops`, `collectWorldDrop`, and `advanceWorldDrop` with a 0.75-second killer-priority window and 12-second lifetime.
- Adds immutable `LocalWorldDropSnapshot[]` to `LocalMatchSnapshot`.

- [ ] **Step 1: Write and run failing fairness tests**

Assert literal allocations `{ blue: 5, red: 5 }` for two equal claims on 10 units and `{ blue: 4, red: 8 }` for claims 10/20 on 12 units.

Run: `npm exec vitest -- run tests/domain/SharedCollection.test.ts`

Expected: FAIL because the allocator does not exist.

- [ ] **Step 2: Implement proportional allocation without input-order bias**

Sort only for deterministic remainder handling; compute each claim from the same pre-transfer node state.

- [ ] **Step 3: Write and run failing drop lifecycle tests**

Assert that 35 material and 17 soul create two drops, a non-killer cannot collect before 0.75 seconds, collection respects capacity, and the remaining amount expires at 12 seconds.

Run: `npm exec vitest -- run tests/domain/WorldDropRules.test.ts`

Expected: FAIL because the drop module does not exist.

- [ ] **Step 4: Implement drop rules and simulation integration**

Pass the attacker team to player defeat, create pooled snapshot-compatible drops at the defeated position, auto-collect within the resource radius, and emit structured pickup/expiry events.

- [ ] **Step 5: Replace sequential node collection with shared allocation**

Build all in-range claims first, allocate from one node snapshot, then apply inventory and node changes.

- [ ] **Step 6: Verify conservation and integration**

Run: `npm exec vitest -- run tests/domain/SharedCollection.test.ts tests/domain/WorldDropRules.test.ts tests/domain/LocalMatchSimulation.test.ts && npm run typecheck:domain && npm run typecheck:cocos`

Expected: all pass and total dropped + protected resources equals pre-defeat carried amount.

- [ ] **Step 7: Commit**

```powershell
git add assets/scripts/domain/SharedCollection.ts assets/scripts/domain/WorldDropRules.ts assets/scripts/simulation/LocalMatchSimulation.ts tests/domain/SharedCollection.test.ts tests/domain/WorldDropRules.test.ts tests/domain/LocalMatchSimulation.test.ts
git commit -m "feat: add fair gathering and contested defeat loot"
```

### Task 6: Make the center objective contestable

**Files:**
- Create: `assets/scripts/domain/CenterControlRules.ts`
- Create: `tests/domain/CenterControlRules.test.ts`
- Modify: `assets/scripts/battle/FinalCollapse.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Modify: `tests/domain/FinalCollapse.test.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Produces: `advanceCenterControl(state, presentTeamIds, deltaSeconds)` with a 2-second capture time.
- Extends final-collapse state with contender, progress, and contested fields.

- [ ] **Step 1: Write failing center-control tests**

Assert that one team captures after two seconds, two teams pause progress, an enemy can later replace the owner, and eliminating the owner clears ownership.

Run: `npm exec vitest -- run tests/domain/CenterControlRules.test.ts tests/domain/FinalCollapse.test.ts`

Expected: FAIL because center control is currently one-touch permanent ownership.

- [ ] **Step 2: Implement pure control progression**

Deduplicate/sort present teams, clamp progress to 0–1, keep owner presence stable, pause when contested, and reset contender when the sole present team changes.

- [ ] **Step 3: Integrate final-collapse updates and HUD state**

Replace `centerObjectiveOwnerId === null` one-touch logic. Show only one short state: `占领中`, `争夺中`, or `界心属于阵营` plus the progress ring.

- [ ] **Step 4: Verify**

Run: `npm exec vitest -- run tests/domain/CenterControlRules.test.ts tests/domain/FinalCollapse.test.ts tests/domain/LocalMatchSimulation.test.ts && npm run typecheck:domain && npm run typecheck:cocos`

Expected: all pass.

- [ ] **Step 5: Commit**

```powershell
git add assets/scripts/domain/CenterControlRules.ts assets/scripts/battle/FinalCollapse.ts assets/scripts/simulation/LocalMatchSimulation.ts assets/scripts/ui/BattleHud.ts tests/domain/CenterControlRules.test.ts tests/domain/FinalCollapse.test.ts tests/domain/LocalMatchSimulation.test.ts
git commit -m "feat: make the final center objective contestable"
```

### Task 7: Route monster archetypes through real local targets

**Files:**
- Modify: `assets/scripts/ai/MonsterBrain.ts`
- Modify: `tests/domain/MonsterWave.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Consumes: `MonsterBrain.selectTarget(targets)`.
- Produces: live target id/kind, ranged standoff movement, elite charge state, siege building damage, and Boss quake anticipation.

- [ ] **Step 1: Write failing target-and-trajectory tests**

Assert that siege selects a live tower before a core, elite selects a nearby hero, ranged stops outside melee distance, and Boss enters `quake` before applying quake damage.

Run: `npm exec vitest -- run tests/domain/MonsterWave.test.ts tests/domain/LocalMatchSimulation.test.ts`

Expected: FAIL because runtime monsters currently move directly to a team home position.

- [ ] **Step 2: Add target identity and building durability to snapshots**

Store `targetId`/`targetKind` on monsters and `hp`/`maxHp` on buildings. Re-evaluate through `MonsterBrain` at the existing 10 Hz/2 Hz intervals.

- [ ] **Step 3: Implement movement modes**

Use acceleration and deceleration instead of constant translation; ranged units back away inside their minimum range, elites use a deterministic charge wind-up, and Boss quake applies after the 1.2-second anticipation.

- [ ] **Step 4: Replace wave deletion with retreat resolution**

At a non-final assault end, mark surviving monsters as retreating/defeated and release them after their defeat duration; emit bounded loot cues instead of clearing the array immediately.

- [ ] **Step 5: Verify and commit**

Run: `npm exec vitest -- run tests/domain/MonsterWave.test.ts tests/domain/LocalMatchSimulation.test.ts && npm run test:stress && npm run typecheck:domain && npm run typecheck:cocos`

Expected: all pass; monster peak remains bounded.

```powershell
git add assets/scripts/ai/MonsterBrain.ts assets/scripts/simulation/LocalMatchSimulation.ts tests/domain/MonsterWave.test.ts tests/domain/LocalMatchSimulation.test.ts
git commit -m "feat: give monster archetypes readable tactical behavior"
```

### Task 8: Add one active skill and interruptible retreat

**Files:**
- Create: `assets/scripts/domain/TacticalActionRules.ts`
- Create: `tests/domain/TacticalActionRules.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/presentation/Boot.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Produces: cooldown-based `activateRouteSkill(teamId)` and `beginRetreat(teamId)` inputs.
- Retreat charges for 0.8 seconds, is interrupted by damage, and returns to an inner home safe point.

- [ ] **Step 1: Write failing pure action-state tests**

Assert cooldown rejection, route-specific effect descriptors, 0.8-second retreat completion, and damage interruption.

Run: `npm exec vitest -- run tests/domain/TacticalActionRules.test.ts`

Expected: FAIL because the module does not exist.

- [ ] **Step 2: Implement action rules and simulation entry points**

Route skills use automatic nearby targeting: equipment cleave burst, body guard pulse, army rally, economy instant secured deposit fraction, territory core shield. No targeting reticle is added.

- [ ] **Step 3: Add keyboard/touch inputs and minimal HUD cooldown shapes**

Use one active-skill button and one retreat button, both at least 48×48 in the 1280×720 safe area. Keep descriptive text behind the accessibility/first-run layer.

- [ ] **Step 4: Verify and commit**

Run: `npm exec vitest -- run tests/domain/TacticalActionRules.test.ts tests/domain/LocalMatchSimulation.test.ts && npm run typecheck:domain && npm run typecheck:cocos`

Expected: all pass.

```powershell
git add assets/scripts/domain/TacticalActionRules.ts assets/scripts/simulation/LocalMatchSimulation.ts assets/scripts/presentation/Boot.ts assets/scripts/ui/BattleHud.ts tests/domain/TacticalActionRules.test.ts tests/domain/LocalMatchSimulation.test.ts
git commit -m "feat: add low-input tactical agency"
```

### Task 9: P0 verification and durable checkpoint

**Files:**
- Modify: `docs/progress.md`
- Modify: `docs/memory/2026-08-09.md`
- Create: `docs/reviews/004-gameplay-truth-p0-qa.md`
- Modify: `docs/reviews/README.md`

**Interfaces:**
- Produces: one evidence-backed gate for starting dynamic C/D/G art.

- [ ] **Step 1: Run the full automated suite**

Run: `npm test && npm run test:art-tools && npm run validate:art && npm run validate:art-runtime && npm run typecheck:domain && npm run typecheck:cocos`

Expected: all commands exit 0.

- [ ] **Step 2: Run platform builds**

Run: `npm run build:cocos:web && npm run build:cocos:wechat && npm run build:cocos:wechat4`

Expected: Web index and both WeChat `game.json` files exist.

- [ ] **Step 3: Record exact evidence and remaining manual gates**

Document test counts, 2p/4p stress peaks, art ledger counts, build outputs, browser limitation, and pending true-device/5-player tests. Do not mark manual gates passed.

- [ ] **Step 4: Commit**

```powershell
git add docs/progress.md docs/memory/2026-08-09.md docs/reviews
git commit -m "docs: verify truthful gameplay checkpoint"
```
