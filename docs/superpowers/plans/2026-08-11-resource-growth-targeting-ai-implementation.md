# Resource Growth, Target Feedback, and Bot Steering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect deposited resources to visible player/building growth, remove Bot direction oscillation, and add readable target, transformation, and divine-weapon feedback.

**Architecture:** Pure TypeScript planners own contribution thresholds, building caps, steering, target cues, and progression visuals. `LocalMatchSimulation` integrates only state transitions and emits bounded events; Cocos presenters consume snapshots and plans without changing rules. Existing sprites remain the identity layer while code-native armor, weapon, aura, and transformation layers avoid route-by-stage asset explosion.

**Tech Stack:** Cocos Creator 3.8.8, TypeScript, Vitest, Cocos `Graphics`, existing node pools and deterministic local simulation.

## Global Constraints

- Preserve proximity-only collection, automatic deposit, fixed automatic construction, and automatic combat.
- Do not add a third spendable resource, build menu, click-to-collect, click-to-upgrade, or drag placement.
- Keep wave growth choices separate from resource contribution growth.
- Keep event history bounded to 100 and pool repeated presentation nodes.
- Support reduced motion and low quality in every new cue.

---

### Task 1: Resource contribution and universal form rules

**Files:**
- Create: `assets/scripts/domain/ResourceGrowthRules.ts`
- Create: `tests/domain/ResourceGrowthRules.test.ts`

**Interfaces:**
- Produces: `HeroFormStage`, `ResourceContributionState`, `createResourceContributionState()`, `recordResourceDeposit()`, `heroFormStats()`, `contributionProgress()`.

- [x] **Step 1: Write the failing contribution tests**

```ts
expect(recordResourceDeposit(createResourceContributionState(), 'material', 120).formStage).toBe(1);
expect(recordResourceDeposit(createResourceContributionState(), 'soul', 180).formStage).toBe(2);
expect(heroFormStats(3)).toEqual({ damageMultiplier: 1.18, maxHpMultiplier: 1.12, visualScale: 1.18 });
```

- [x] **Step 2: Run the test and verify missing-module failure**

Run: `npx vitest run tests/domain/ResourceGrowthRules.test.ts`

- [x] **Step 3: Implement immutable contribution rules**

```ts
export const FORM_THRESHOLDS = [0, 120, 360, 720] as const;
export function recordResourceDeposit(state: ResourceContributionState, type: ResourceType, amount: number): ResourceContributionState {
  const contribution = state.contribution + amount * (type === 'soul' ? 2 : 1);
  return { ...state, contribution, formStage: heroFormStageForContribution(contribution) };
}
```

- [x] **Step 4: Run the focused test until green**

Run: `npx vitest run tests/domain/ResourceGrowthRules.test.ts`

### Task 2: Simulation contribution, building caps, and telemetry

**Files:**
- Create: `assets/scripts/domain/AutomaticBuildingUpgradeRules.ts`
- Create: `tests/domain/AutomaticBuildingUpgradeRules.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/domain/PlaytestTelemetry.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`
- Modify: `tests/domain/PlaytestTelemetry.test.ts`

**Interfaces:**
- Consumes: Task 1 contribution functions.
- Produces: `automaticBuildingLevelCap(waveNumber, baseTier)`, player `resourceContribution`, `FORM_STAGE_UP` event, contribution/upgrade telemetry.

- [x] **Step 1: Write failing level-cap and integration tests**

```ts
expect(automaticBuildingLevelCap(1, 1)).toBe(1);
expect(automaticBuildingLevelCap(2, 1)).toBe(2);
expect(automaticBuildingLevelCap(4, 1)).toBe(3);
expect(automaticBuildingLevelCap(1, 3)).toBe(3);
```

The simulation test drives a player to collect and return, then asserts contribution increased and a threshold crossing emitted exactly one `FORM_STAGE_UP`.

- [x] **Step 2: Verify tests fail for missing state and event**

Run: `npx vitest run tests/domain/AutomaticBuildingUpgradeRules.test.ts tests/domain/LocalMatchSimulation.test.ts`

- [x] **Step 3: Integrate deposit contribution before warehouse storage**

```ts
const previousStage = player.resourceContribution.formStage;
player.resourceContribution = recordResourceDeposit(player.resourceContribution, type, result.deposited);
if (player.resourceContribution.formStage > previousStage) this.emitFormStageUp(player);
```

Use `automaticBuildingLevelCap(snapshot.waveNumber, player.growth.baseTier)` instead of comparing building level directly with `baseTier`.

- [x] **Step 4: Apply universal form combat and health multipliers**

Compute player maximum HP from route and form multipliers, and multiply player attack damage by `heroFormStats(formStage).damageMultiplier` without mutating route state.

- [x] **Step 5: Run focused tests and existing simulation suite**

Run: `npx vitest run tests/domain/ResourceGrowthRules.test.ts tests/domain/AutomaticBuildingUpgradeRules.test.ts tests/domain/LocalMatchSimulation.test.ts tests/domain/PlaytestTelemetry.test.ts`

### Task 3: Bot arrival steering and facing lock

**Files:**
- Create: `assets/scripts/domain/BotSteeringPlanner.ts`
- Create: `tests/domain/BotSteeringPlanner.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Produces: `planBotSteeringInput()`, `botArrivalRadius()`, `shouldLockCombatFacing()`.

- [x] **Step 1: Write failing arrival and reversal tests**

```ts
expect(planBotSteeringInput({ position: { x: 0, y: 0 }, target: { x: 20, y: 0 }, previousInput: { x: 1, y: 0 }, arrivalRadius: 30, slowdownRadius: 70, deltaSeconds: 0.1 })).toEqual({ x: 0, y: 0 });
expect(planBotSteeringInput({ position: { x: 0, y: 0 }, target: { x: 50, y: 0 }, previousInput: { x: 0, y: 0 }, arrivalRadius: 30, slowdownRadius: 70, deltaSeconds: 0.1 }).x).toBeGreaterThan(0);
```

- [x] **Step 2: Verify the test fails because the planner does not exist**

Run: `npx vitest run tests/domain/BotSteeringPlanner.test.ts`

- [x] **Step 3: Implement arrival hold, slowdown, and acceleration limits**

The desired magnitude is zero inside `arrivalRadius`, linear inside the slowdown band, and one outside. Move each input component toward desired input by at most `5.5 * deltaSeconds`.

- [x] **Step 4: Integrate intent-specific radii and combat locks**

Call the planner from `updateBotInputs(dt)`. Use radii collect 30, return/defend 52, raid 76, center 46. While `attack`, `skill`, or `hurt` action lock is active, return zero input and preserve facing.

- [x] **Step 5: Add a simulation regression that counts rapid direction reversals**

Run a Bot for at least 20 seconds and assert no two high-speed dot products below `-0.8` occur inside 0.3 seconds outside retreat.

- [x] **Step 6: Run steering and simulation tests**

Run: `npx vitest run tests/domain/BotSteeringPlanner.test.ts tests/domain/LocalMatchSimulation.test.ts`

### Task 4: World target and aggro cues

**Files:**
- Create: `assets/scripts/domain/TargetCuePlanner.ts`
- Create: `tests/domain/TargetCuePlanner.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`

**Interfaces:**
- Produces: player `combatTargetId`; `planTargetCues()` returning at most one `local-target`, one `enemy-aggro`, and one `monster-aggro` cue.

- [x] **Step 1: Write failing cue-priority tests**

```ts
expect(planTargetCues(snapshot, 'blue').map((cue) => cue.kind)).toEqual([
  'local-target',
  'enemy-aggro',
  'monster-aggro',
]);
```

Assert color-independent shapes are `solid-crescent`, `notched-horns`, and `beast-eye`.

- [x] **Step 2: Verify missing planner failure**

Run: `npx vitest run tests/domain/TargetCuePlanner.test.ts`

- [x] **Step 3: Track current automatic-combat target in simulation snapshots**

Set `combatTargetId` before attack and clear it when no valid target is inside range. Do not expose exact hidden resources or off-screen enemy values.

- [x] **Step 4: Draw contextual world markers**

Add a dedicated `TargetCues` `Graphics` layer. Draw local solid gold/cyan crescent, hostile red/orange notched horns, and monster purple beast eye with a cracked diamond for core targets. Limit to three cues and disable secondary strokes in low quality.

- [x] **Step 5: Run target planner and Cocos type checks**

Run: `npx vitest run tests/domain/TargetCuePlanner.test.ts && npm run typecheck:cocos`

### Task 5: Weak-to-strong hero progression and transformation feedback

**Files:**
- Create: `assets/scripts/domain/HeroProgressionPresentation.ts`
- Create: `tests/domain/HeroProgressionPresentation.test.ts`
- Modify: `assets/scripts/domain/VisualCuePlanner.ts`
- Modify: `assets/scripts/presentation/resource/ResourceTokenPresenter.ts`
- Modify: `assets/scripts/presentation/art/ActorPresenter.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`

**Interfaces:**
- Produces: `planHeroProgressionAppearance()`, `form-transform` visual cue, stage progress HUD glyphs.

- [x] **Step 1: Write failing stage appearance and transform tests**

```ts
expect(planHeroProgressionAppearance(0)).toMatchObject({ scale: 0.9, armorTier: 0, auraRings: 0, damaged: true });
expect(planHeroProgressionAppearance(3)).toMatchObject({ scale: 1.12, armorTier: 2, auraRings: 2, damaged: false });
expect(planVisualCues([formStageEvent], 0)[0].kind).toBe('form-transform');
```

- [x] **Step 2: Verify tests fail for missing progression behavior**

Run: `npx vitest run tests/domain/HeroProgressionPresentation.test.ts tests/domain/VisualCuePlanner.test.ts`

- [x] **Step 3: Apply stage tint and scale to formal hero sprites**

Stage 0 uses cold-gray tint and the 0.90 form scale; stages restore faction color and add armor/aura overlays through `BattleView`, while route `heroScale` multiplies the universal form scale.

- [x] **Step 4: Implement the 0.78-second transformation cue**

Extend pooled visual cues to draw inward resource motes, a compressed anticipation ring, an expanding silhouette ring, and fading faction/gold rays. Reduced motion uses a 0.16-second static rim.

- [x] **Step 5: Add a compact four-stage HUD progress strip**

Show four silhouette pips and the next threshold near stored resources; do not add a new currency label or paragraph.

- [x] **Step 6: Run progression, visual cue, and UI tests/type checks**

Run: `npx vitest run tests/domain/HeroProgressionPresentation.test.ts tests/domain/VisualCuePlanner.test.ts && npm run typecheck:cocos`

### Task 6: Divine weapon silhouette and third-hit payoff

**Files:**
- Create: `assets/scripts/domain/DivineWeaponRules.ts`
- Create: `tests/domain/DivineWeaponRules.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/domain/GrowthPreviewPlanner.ts`
- Modify: `tests/domain/GrowthPreviewPlanner.test.ts`

**Interfaces:**
- Produces: `divineWeaponProfile(tier)`, `isEmpoweredWeaponHit(sequence, tier)` and weapon sequence in player snapshot.

- [x] **Step 1: Write failing tier and empowered-hit tests**

```ts
expect(divineWeaponProfile(1)).toMatchObject({ silhouette: 'broken', length: 28 });
expect(divineWeaponProfile(4)).toMatchObject({ silhouette: 'realm-blade', length: 72, cleaveBonus: 2 });
expect(isEmpoweredWeaponHit(3, 4)).toBe(true);
expect(isEmpoweredWeaponHit(2, 4)).toBe(false);
```

- [x] **Step 2: Verify the tests fail for missing rules**

Run: `npx vitest run tests/domain/DivineWeaponRules.test.ts`

- [x] **Step 3: Implement deterministic weapon profiles and combat sequence**

Track successful player attack sequence. Tier 4 empowers every third successful attack with two extra cleave targets and a wider shock arc; lower tiers keep existing balance multipliers.

- [x] **Step 4: Draw the weapon layer for formal sprites**

Draw broken, restored, broad, and realm-blade silhouettes with outline, notch, faction accent, and tier-specific trail. Anchor it to facing and action phase; do not rely on the fallback hero drawing path.

- [x] **Step 5: Update growth previews and run fixed-route diagnostics**

Run: `npx vitest run tests/domain/DivineWeaponRules.test.ts tests/domain/GrowthPreviewPlanner.test.ts && npm run report:balance`

### Task 7: Full QA, artifacts, and durable project state

**Files:**
- Modify: `docs/progress.md`
- Create: `docs/memory/2026-08-11-resource-growth-optimization.md`
- Modify: this plan, checking completed steps.

**Interfaces:**
- Consumes all previous tasks and produces release evidence.

- [x] **Step 1: Run complete automated gates**

Run: `npm test`, `npm run typecheck:domain`, `npm run typecheck:cocos`, `npm run test:art-tools`, `npm run validate:art`, `npm run validate:art-runtime`.

- [x] **Step 2: Build Web and both WeChat packages**

Run: `npm run build:cocos:web`, `npm run build:cocos:wechat`, `npm run build:cocos:wechat4`, `npm run validate:wechat-package`.

- [x] **Step 3: Capture fixed-shape runtime evidence**

Capture FTUE weak stage, first form transformation, level-two building upgrade, local/enemy/monster target cues, tier-four divine weapon, four-player assault, and finished result. Require `errors=[]`, `artError=null`, no animation fallback, bounded pools, and loaded audio.

- [x] **Step 4: Update progress and memory with facts only**

Record exact test counts, build outputs, package sizes, screenshot paths, remaining real-player/device gates, and no unsupported retention claim.

- [x] **Step 5: Review the final diff and commit intentionally**

Run: `git diff --check`, `git status --short`, and inspect scoped diff before commit.
