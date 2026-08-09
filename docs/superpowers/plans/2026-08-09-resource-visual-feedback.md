# Resource Visual Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make collection, carrying, home release, target absorption, construction spending, and resource purpose readable through world animation and icons with minimal routine text.

**Architecture:** Simulation events carry structured resource/source/target data rather than presentation text. A pure `VisualCuePlanner` converts new events into bounded cues and merges high-frequency transfers into 0.1-second batches. Pooled Cocos presenters animate resource tokens, node depletion, container fullness, destination absorption, and HUD deltas without changing resource rules.

**Tech Stack:** TypeScript, Vitest, Cocos Creator 3.8.8 Graphics/Sprite/Label, existing event cache and node pools.

## Global Constraints

- Automatic proximity collection/deposit/building remains unchanged; no resource click button.
- Material means construction/territory and uses green wood-stone shapes; soul means advanced construction/growth and uses purple crystal-flame shapes.
- Color always has shape and motion redundancy.
- Routine long context sentences are hidden after first teaching; critical danger and accessibility text remain available.
- High-frequency effects and sounds are pooled and batched; numerical resource transfer remains exact.
- Reduced-motion mode uses opacity/fill changes instead of bouncing, screen shake, or long travel.
- UI touch targets remain at least 48×48 design pixels.

---

### Task 1: Structured resource event payloads

**Files:**
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Create: `assets/scripts/domain/VisualEventTypes.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`
- Modify: `tests/domain/ResourceRules.test.ts`

**Interfaces:**
- Extends `MatchEventCode` with `BUILD_FUNDED`.
- Extends `LocalMatchEvent` with required `atSeconds` and optional `resourceType`, `sourceId`, `targetId`, `sourcePosition`, and `targetPosition`.
- Replaces positional `emit` parameters with one typed payload object.

- [ ] **Step 1: Write failing event-payload tests**

```ts
it('emits spatial resource data without parsing the message', () => {
  const simulation = new LocalMatchSimulation({ botTeams: ['blue', 'red'] });
  const snapshot = runFor(simulation, 28);
  const collect = snapshot.events.find((event) => event.code === 'COLLECT');
  const deposit = snapshot.events.find((event) => event.code === 'DEPOSIT');
  expect(collect).toMatchObject({ resourceType: 'material', sourceId: expect.any(String), targetId: 'blue' });
  expect(collect?.sourcePosition).toBeDefined();
  expect(deposit?.targetPosition).toEqual(snapshot.players.blue.homePosition);
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- LocalMatchSimulation`

Expected: FAIL because event payloads do not include resource data.

- [ ] **Step 3: Define structured payload types**

```ts
export interface ResourceEventPayload {
  readonly resourceType: ResourceType;
  readonly amount: number;
  readonly sourceId: string;
  readonly targetId: string;
  readonly sourcePosition: WorldPoint;
  readonly targetPosition: WorldPoint;
}
```

Change `emit` to:

```ts
private emit(event: Omit<LocalMatchEvent, 'serial' | 'atSeconds'>): void {
  this.events.push({ serial: ++this.eventSerial, atSeconds: this.elapsedSeconds, ...event });
  if (this.events.length > 100) this.events.splice(0, this.events.length - 100);
}
```

- [ ] **Step 4: Emit COLLECT, DEPOSIT, and BUILD_FUNDED data**

`COLLECT` travels node → hero. `DEPOSIT` travels hero → home core. `BUILD_FUNDED` travels home core → the active fixed build site and is emitted only when `applyBuildDeposit` transfers more than zero. Every event uses simulation `atSeconds`, never render time.

- [ ] **Step 5: Run tests and commit**

```powershell
npm test -- ResourceRules LocalMatchSimulation
npm run typecheck:domain
git add assets/scripts/domain/VisualEventTypes.ts assets/scripts/simulation/LocalMatchSimulation.ts tests/domain/LocalMatchSimulation.test.ts tests/domain/ResourceRules.test.ts
git commit -m "feat: emit structured spatial resource events"
```

### Task 2: Pure visual cue planner with batching

**Files:**
- Create: `assets/scripts/domain/VisualCuePlanner.ts`
- Create: `tests/domain/VisualCuePlanner.test.ts`

**Interfaces:**
- Produces `VisualCue` and `planVisualCues(events, afterSerial): VisualCue[]`.
- Batches matching `kind/resourceType/sourceId/targetId` events whose `atSeconds` simulation timestamps are within 0.1 seconds.

- [ ] **Step 1: Write failing batching tests**

```ts
it('merges only equivalent resource transfers inside 0.1 seconds', () => {
  const cues = planVisualCues([
    resourceEvent(1, 1.00, 'COLLECT', 'material', 2),
    resourceEvent(2, 1.08, 'COLLECT', 'material', 3),
    resourceEvent(3, 1.09, 'COLLECT', 'soul', 4),
  ], 0);
  expect(cues).toHaveLength(2);
  expect(cues[0]).toMatchObject({ kind: 'collect-token', amount: 5, eventSerials: [1, 2] });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- VisualCuePlanner`

Expected: FAIL because the planner does not exist.

- [ ] **Step 3: Implement cue types and stable keys**

```ts
export type VisualCueKind = 'collect-token' | 'deposit-token' | 'build-token' | 'build-complete';

export interface VisualCue {
  readonly key: string;
  readonly kind: VisualCueKind;
  readonly resourceType?: ResourceType;
  readonly amount: number;
  readonly from: WorldPoint;
  readonly to: WorldPoint;
  readonly startedAt: number;
  readonly duration: number;
  readonly eventSerials: readonly number[];
}
```

Use durations: collect `0.28s`, deposit `0.38s`, build transfer `0.32s`, build complete `0.65s`. Sort by first event serial for deterministic replay.

- [ ] **Step 4: Run tests and commit**

```powershell
npm test -- VisualCuePlanner
npm run typecheck:domain
git add assets/scripts/domain/VisualCuePlanner.ts tests/domain/VisualCuePlanner.test.ts
git commit -m "feat: plan bounded resource visual cues"
```

### Task 3: Pooled token arcs and absorption effects

**Files:**
- Create: `assets/scripts/presentation/resource/ResourceTokenPresenter.ts`
- Create: `assets/scripts/presentation/resource/VisualEventBridge.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/presentation/CocosNodePool.ts`

**Interfaces:**
- `VisualEventBridge.consume(snapshot, now)` creates only cues newer than `lastSerial`.
- `ResourceTokenPresenter.configure(cue, progress, reducedMotion)` renders icon, scale, alpha, and position.

- [ ] **Step 1: Add pool observability**

Expose `activeCount` and `inactiveCount` on `CocosNodePool` and add a unit test confirming release/reuse never increments `createdCount` after peak capacity.

- [ ] **Step 2: Implement arc movement**

```ts
function cuePosition(cue: VisualCue, progress: number): WorldPoint {
  const t = Math.min(1, Math.max(0, progress));
  const lift = Math.sin(Math.PI * t) * 24;
  return {
    x: cue.from.x + (cue.to.x - cue.from.x) * t,
    y: cue.from.y + (cue.to.y - cue.from.y) * t + lift,
  };
}
```

Material tokens use a chunky green wood-stone icon; soul tokens use a purple diamond with flame tail. Reduced motion uses straight interpolation, alpha fade, and no lift.

- [ ] **Step 3: Implement absorption staging**

At `progress >= 0.82`, shrink the token to 70%; at arrival, pulse only the destination rim for `0.15s`. Do not flash the full screen.

- [ ] **Step 4: Integrate bridge and expose QA counts**

Add `resourceToken` and `visualCue` counts to `__SHANHAI_QA__.pooledNodes`. Destroy/release all nodes when restarting or destroying the view.

- [ ] **Step 5: Typecheck, build, and commit**

```powershell
npm test
npm run typecheck:cocos
npm run build:cocos:web
git add assets/scripts/presentation/resource assets/scripts/presentation/BattleView.ts assets/scripts/presentation/CocosNodePool.ts
git commit -m "feat: animate pooled resource transfer feedback"
```

### Task 4: Resource node depletion and carried-container silhouette

**Files:**
- Create: `assets/scripts/presentation/resource/ResourceNodePresenter.ts`
- Create: `assets/scripts/presentation/resource/CarryPresenter.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Test: `tests/domain/ResourcePresentationState.test.ts`

**Interfaces:**
- `depletionTier(remaining, maxAmount): 'full' | 'medium' | 'low' | 'empty'`.
- `carryTier(amount, capacity): 'empty' | 'half' | 'full'`.

- [ ] **Step 1: Write exact boundary tests**

```ts
expect(depletionTier(100, 100)).toBe('full');
expect(depletionTier(50, 100)).toBe('medium');
expect(depletionTier(20, 100)).toBe('low');
expect(depletionTier(0, 100)).toBe('empty');
expect(carryTier(0, 100)).toBe('empty');
expect(carryTier(49, 100)).toBe('half');
expect(carryTier(80, 100)).toBe('full');
```

Use thresholds: full `> 0.66`, medium `> 0.25`, low `> 0`, empty `= 0`; carry empty `<= 0.02`, half `< 0.75`, full `>= 0.75`.

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- ResourcePresentationState`

Expected: FAIL because the state functions do not exist.

- [ ] **Step 3: Implement state functions and presenters**

Resolve `RES-MATERIAL-001`/`RES-SOUL-001` frames by depletion tier. Resolve `GEAR-BAG-001` or `RES-CART-CARGO-001` by carry tier. Keep the actor foot anchor unchanged while the container silhouette grows.

- [ ] **Step 4: Verify graybox fallback**

When a resource SpriteFrame is missing, draw the current diamond shape and still expose depletion through size/segment count.

- [ ] **Step 5: Test and commit**

```powershell
npm test -- ResourcePresentationState
npm run typecheck:cocos
git add assets/scripts/presentation/resource assets/scripts/presentation/BattleView.ts tests/domain/ResourcePresentationState.test.ts
git commit -m "feat: visualize depletion and carried resource volume"
```

### Task 5: Destination funding and construction payoff

**Files:**
- Create: `assets/scripts/presentation/resource/BuildFundingPresenter.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Test: `tests/domain/BuildRules.test.ts`

**Interfaces:**
- Building snapshots expose `materialFundedRatio`, `soulFundedRatio`, and `nextRequiredResource`.
- Presenter draws shape-coded sockets and fill without reading localized strings.

- [ ] **Step 1: Add failing snapshot tests** asserting both funding ratios are finite `0..1` and exact at empty, partially funded, and threshold-complete states.

- [ ] **Step 2: Extend building snapshots** from existing cost/funded data; do not duplicate costs in presentation code.

- [ ] **Step 3: Implement world-space funding sockets**

Material socket is a notched green square; soul socket is a purple diamond. The active missing resource socket is larger by 12% and pulses once when approached. Completion switches to `BLD-BUILD-001` construction silhouette, then `VFX-BUILD-COMPLETE-001` and the new building level.

- [ ] **Step 4: Verify**

```powershell
npm test -- BuildRules
npm run typecheck:domain
npm run typecheck:cocos
```

- [ ] **Step 5: Commit**

```powershell
git add assets/scripts/presentation/resource/BuildFundingPresenter.ts assets/scripts/presentation/BattleView.ts assets/scripts/simulation/LocalMatchSimulation.ts tests/domain/BuildRules.test.ts
git commit -m "feat: show resource purpose through building funding"
```

### Task 6: Minimal-text resource HUD and accessibility fallback

**Files:**
- Modify: `assets/scripts/ui/BattleHud.ts`
- Modify: `assets/scripts/presentation/UiKit.ts`
- Create: `assets/scripts/ui/AccessibilitySettings.ts`
- Create: `tests/domain/AccessibilitySettings.test.ts`

**Interfaces:**
- `AccessibilitySettings` exposes `showInteractionText` and `reducedMotion` with defaults `false`.
- HUD displays resource icon + value, backpack segmented fill, and short critical messages.

- [ ] **Step 1: Write settings default/override tests**

```ts
expect(createAccessibilitySettings()).toEqual({ showInteractionText: false, reducedMotion: false });
expect(createAccessibilitySettings({ reducedMotion: true }).reducedMotion).toBe(true);
```

- [ ] **Step 2: Replace routine context sentences**

Default `contextLabel` is empty during ordinary collect/deposit. Keep short text for first teaching, wave warning, final collapse, and when `showInteractionText` is true.

- [ ] **Step 3: Add visual deltas**

On stored-resource increase, pulse the matching icon from 100% to 112% and back within `0.18s`; on spending, animate a downward notch and the destination socket. Never animate the whole HUD.

- [ ] **Step 4: Validate readability** at 1280×720, gray scale, and reduced-motion mode. Interactive settings buttons retain 48×48 hit areas.

- [ ] **Step 5: Run and commit**

```powershell
npm test -- AccessibilitySettings
npm run typecheck:cocos
npm run build:cocos:web
git add assets/scripts/ui assets/scripts/presentation/UiKit.ts tests/domain/AccessibilitySettings.test.ts
git commit -m "feat: replace routine resource text with visual feedback"
```

### Task 7: End-to-end resource feedback QA

**Files:**
- Create: `docs/reviews/003-resource-feedback-qa.md`
- Modify: `docs/playtest-script.md`
- Modify: `docs/progress.md`

**Interfaces:**
- Produces recorded checks for collect, carry, deposit, build funding, completion, reduced motion, pool bounds, and player comprehension.

- [ ] **Step 1: Build and run automated modes**

```powershell
npm test
npm run typecheck:domain
npm run typecheck:cocos
npm run build:cocos:web
npm run build:cocos:wechat
npm run build:cocos:wechat4
```

- [ ] **Step 2: Browser QA** with `?autoplay=1&fast=1` and `?players=4&autoplay=1&fast=1`. Record screenshots at node full/medium/low, bag half/full, deposit arc, build absorption, and build completion.

- [ ] **Step 3: Comprehension check** asks five players what each resource does after one minute without reading instructions. Pass requires at least four correctly map material to construction and soul to advanced/growth power.

- [ ] **Step 4: Performance check** confirms token/VFX node count reaches a peak and then reuses nodes; no growth after result.

- [ ] **Step 5: Commit QA evidence**

```powershell
git add docs/reviews/003-resource-feedback-qa.md docs/playtest-script.md docs/progress.md
git commit -m "test: verify resource visual feedback loop"
```
