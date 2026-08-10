# Player Action Visual Feedback P0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the first-session resource, return, build and growth choices readable as one causal visual chain without adding manual interaction.

**Architecture:** Add small pure TypeScript planners for layout, build/FTUE emphasis, risk presentation and growth preview. Existing Cocos `BattleHud`, `BattleView` and resource presenters consume those immutable plans and remain responsible only for drawing and input wiring.

**Tech Stack:** Cocos Creator 3.x, TypeScript, Vitest, existing `Graphics`/`Label` UI primitives, project headless Edge/CDP capture tools.

## Global Constraints

- Keep automatic collection, automatic deposit, fixed build sites and automatic combat unchanged.
- Keep the 1280×720 design coordinate system and a 36-unit title-safe margin.
- Every touch target is at least 48×48 and neighboring targets have at least 12 units of separation in this P0 layout.
- Critical meaning uses color plus shape/direction; reduced-motion mode retains all semantic states.
- New repeated visuals use existing `Graphics` or existing pools; do not create per-frame nodes.
- No new growth routes, resources, menus, equipment systems or server features.
- Follow strict TDD: every new behavior is first observed failing for the intended reason.

---

### Task 1: Safe Bottom-Right HUD Layout

**Files:**
- Create: `assets/scripts/domain/BattleHudLayout.ts`
- Create: `assets/scripts/domain/BattleHudLayout.ts.meta`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Test: `tests/domain/BattleHudLayout.test.ts`

**Interfaces:**
- Produces: `BATTLE_HUD_LAYOUT`, `hudRectsOverlap(left, right, gap)`, `hudRectInsideSafeArea(rect)`.
- `BattleHud` consumes centers and dimensions for retreat, skill and minimap placement.

- [x] **Step 1: Write the failing layout tests**

```ts
import { describe, expect, it } from 'vitest';
import {
  BATTLE_HUD_LAYOUT,
  hudRectInsideSafeArea,
  hudRectsOverlap,
} from '../../assets/scripts/domain/BattleHudLayout';

describe('BattleHudLayout', () => {
  it('keeps retreat, skill and minimap separated by the required gap', () => {
    const { retreat, skill, minimap, minimumGap } = BATTLE_HUD_LAYOUT;
    expect(hudRectsOverlap(retreat, skill, minimumGap)).toBe(false);
    expect(hudRectsOverlap(skill, minimap, minimumGap)).toBe(false);
    expect(hudRectsOverlap(retreat, minimap, minimumGap)).toBe(false);
  });

  it('keeps every bottom control inside the 36-unit safe area', () => {
    for (const rect of [
      BATTLE_HUD_LAYOUT.retreat,
      BATTLE_HUD_LAYOUT.skill,
      BATTLE_HUD_LAYOUT.minimap,
    ]) expect(hudRectInsideSafeArea(rect)).toBe(true);
  });
});
```

- [x] **Step 2: Run the test and verify RED**

Run: `npx vitest run tests/domain/BattleHudLayout.test.ts`

Expected: FAIL because `BattleHudLayout` does not exist.

- [x] **Step 3: Implement the pure layout contract**

Create `BattleHudLayout.ts` with this public shape:

```ts
export interface HudRect {
  readonly centerX: number;
  readonly centerY: number;
  readonly width: number;
  readonly height: number;
}

export const BATTLE_HUD_LAYOUT = {
  designWidth: 1280,
  designHeight: 720,
  safeMargin: 36,
  minimumGap: 12,
  retreat: { centerX: 294, centerY: -266, width: 88, height: 88 },
  skill: { centerX: 394, centerY: -266, width: 88, height: 88 },
  minimap: { centerX: 525, centerY: -266, width: 150, height: 104 },
} as const;
```

`hudRectsOverlap` expands both rectangles by half the requested gap and tests axis-aligned intersection. `hudRectInsideSafeArea` verifies all four edges against the safe bounds.

- [x] **Step 4: Run GREEN and the related UI tests**

Run: `npx vitest run tests/domain/BattleHudLayout.test.ts tests/domain/SettingsPanelLayout.test.ts`

Expected: both files PASS.

- [x] **Step 5: Apply the layout in `BattleHud`**

Replace hardcoded retreat/skill/minimap positions with `BATTLE_HUD_LAYOUT`. Keep both buttons `88×88`; position the minimap at the planned center. Do not change callbacks or button count.

- [x] **Step 6: Type-check and commit**

Run: `npm run typecheck:cocos`

Commit only the files in this task with message `fix: separate combat controls from minimap`.

### Task 2: FTUE Single Target and Build Acceptance

**Files:**
- Create: `assets/scripts/domain/BuildFeedbackPlanner.ts`
- Create: `assets/scripts/domain/BuildFeedbackPlanner.ts.meta`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/presentation/resource/BuildFundingPresenter.ts`
- Test: `tests/domain/BuildFeedbackPlanner.test.ts`
- Test: `tests/domain/FtueCuePlanner.test.ts`

**Interfaces:**
- Consumes: `FtueCue | null`, `LocalMatchEvent`-compatible event fields, building id/type/phase/progress.
- Produces: `planBuildFeedback(input): BuildFeedbackPlan` with `beacon`, `acceptedProgress`, and `constructionStage`.

- [x] **Step 1: Write failing tests for single-focus and acceptance**

The tests must assert:

- resource/home FTUE hides every build beacon;
- building-stage FTUE target is `primary` and every other own site is `secondary`;
- outside FTUE, preferred unfinished site is `primary`;
- matching `BUILD_PRIORITY_CHANGED` at `now - 0.2` yields `accepted`, while one at `now - 0.43` does not;
- enemy and completed sites are `hidden`;
- `funding → foundation`, `building 0.25 → scaffold`, `building 0.75 → structure`, `complete → complete`.

- [x] **Step 2: Run the tests and verify RED**

Run: `npx vitest run tests/domain/BuildFeedbackPlanner.test.ts tests/domain/FtueCuePlanner.test.ts`

Expected: FAIL because `planBuildFeedback` does not exist.

- [x] **Step 3: Implement `BuildFeedbackPlanner`**

```ts
export type BuildBeaconState = 'hidden' | 'secondary' | 'primary' | 'accepted';
export type ConstructionVisualStage = 'foundation' | 'scaffold' | 'structure' | 'complete';

export interface BuildFeedbackPlan {
  readonly beacon: BuildBeaconState;
  readonly acceptedProgress: number;
  readonly constructionStage: ConstructionVisualStage;
}
```

Acceptance lasts exactly `0.42` seconds. `acceptedProgress` is `1 - age / 0.42`, clamped to `0–1`, only for a blue matching-target event. FTUE `resource`/`home` suppresses every build beacon; FTUE `building` makes only `targetId` primary.

- [x] **Step 4: Run GREEN**

Run: `npx vitest run tests/domain/BuildFeedbackPlanner.test.ts tests/domain/FtueCuePlanner.test.ts`

Expected: PASS.

- [x] **Step 5: Integrate one planned FTUE cue into `BattleView`**

Compute `FtueCue | null` once per render. Pass the same cue to `drawFtueCue` and every `planBuildFeedback` call. Draw states as follows:

- `hidden`: nothing;
- `secondary`: low-alpha single ring, no filled building glyph;
- `primary`: gold double ring and building glyph;
- `accepted`: gold closing arc/double ring with up to 12% scale exaggeration.

- [x] **Step 6: Draw construction stages without new nodes**

Extend `BuildFundingPresenter.draw(graphics, building, stage?)`: retain sockets during funding/upgrading; draw two low poles and a crossbar for `scaffold`; add an upper beam and flag stem for `structure`; draw no extra scaffold for `complete`.

- [x] **Step 7: Type-check, run related tests, and commit**

Run:

```powershell
npx vitest run tests/domain/BuildFeedbackPlanner.test.ts tests/domain/FtueCuePlanner.test.ts tests/domain/BuildPriority.test.ts tests/domain/VisualCuePlanner.test.ts
npm run typecheck:cocos
```

Commit only task files with message `feat: make build intent visually explicit`.

### Task 3: Replace the Risk Formula with a Visual Model

**Files:**
- Create: `assets/scripts/domain/RiskPresentationPlanner.ts`
- Create: `assets/scripts/domain/RiskPresentationPlanner.ts.meta`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Test: `tests/domain/RiskPresentationPlanner.test.ts`
- Test: `tests/domain/RiskIndicator.test.ts`

**Interfaces:**
- Consumes: `RiskIndicatorInput`.
- Produces: `deriveRiskPresentation(input): RiskPresentation` extending the existing derived values.

- [x] **Step 1: Write failing boundary tests**

Assert hand-derived literal cases: danger returns loss 28, return 2 seconds, margin 1, progress `2/3`, `breaking/late`; empty returns `empty/clear`; safe returns `intact/clear`; caution returns `cracked/tight`; ratios remain finite and clamped when remaining time is zero.

- [x] **Step 2: Run and verify RED**

Run: `npx vitest run tests/domain/RiskPresentationPlanner.test.ts tests/domain/RiskIndicator.test.ts`

Expected: FAIL because `RiskPresentationPlanner` is missing.

- [x] **Step 3: Implement the presentation derivation**

```ts
export type RiskPackState = 'empty' | 'intact' | 'cracked' | 'breaking';
export type RiskRouteState = 'clear' | 'tight' | 'late';

export interface RiskPresentation extends RiskIndicator {
  readonly lossAmount: number;
  readonly timeMarginSeconds: number;
  readonly returnProgress: number;
  readonly packState: RiskPackState;
  readonly routeState: RiskRouteState;
}
```

Map `danger → breaking/late`, `caution → cracked/tight`, `safe → intact/clear`, and `empty → empty/clear`. Use `deriveRiskIndicator`, clamp progress to `returnSeconds / max(remainingSeconds, 0.1)`, and round margin to one decimal.

- [x] **Step 4: Run GREEN**

Run: `npx vitest run tests/domain/RiskPresentationPlanner.test.ts tests/domain/RiskIndicator.test.ts`

- [x] **Step 5: Replace the HUD formula**

Replace the single risk label with loss and return labels at font size 18. Show only the integer loss and `Ns`, never `△` or `→` text. Draw a backpack outline with zero/one/two cracks, a house diamond and route arc, plus a triangular break for `late` or a single notch for `tight`.

- [x] **Step 6: Type-check, run tests, and commit**

Run:

```powershell
npx vitest run tests/domain/RiskPresentationPlanner.test.ts tests/domain/RiskIndicator.test.ts tests/domain/AccessibilitySettings.test.ts
npm run typecheck:cocos
```

Commit only task files with message `feat: turn carry risk into glanceable visuals`.

### Task 4: Growth Before/After and Threat-Fit Preview

**Files:**
- Create: `assets/scripts/domain/GrowthPreviewPlanner.ts`
- Create: `assets/scripts/domain/GrowthPreviewPlanner.ts.meta`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Test: `tests/domain/GrowthPreviewPlanner.test.ts`

**Interfaces:**
- Consumes: `GrowthChoice`, current `GrowthState`, and current threat level.
- Produces: `planGrowthPreview(choice, state, threatLevel): GrowthPreviewPlan`.

- [x] **Step 1: Write failing table tests for all five routes**

Assert literal before/after values and icon keys:

- equipment: weapon tier, elite, defense;
- body: hero scale percent, boss, range;
- army: squad count, swarm, hero;
- economy: cart tier, resource, immediate-combat;
- territory: territory radius, siege, mobility.

Also assert threat level 7 changes equipment/body effectiveness to `boss` while leaving metric and opportunity cost stable.

- [x] **Step 2: Run and verify RED**

Run: `npx vitest run tests/domain/GrowthPreviewPlanner.test.ts tests/domain/GrowthRules.test.ts`

Expected: FAIL because `GrowthPreviewPlanner` does not exist.

- [x] **Step 3: Implement the pure preview planner**

Define union types for metric/effective-against/opportunity-cost. Derive before values only from `GrowthState`, after values from `choice.visualDelta`, and normalize hero scale to integer percent.

- [x] **Step 4: Run GREEN**

Run: `npx vitest run tests/domain/GrowthPreviewPlanner.test.ts tests/domain/GrowthRules.test.ts`

- [x] **Step 5: Draw the preview in each growth card**

Pass current blue growth state and threat level into `renderGrowthChoices`. Reduce copy to route title, level and one short metric label. Draw left/right silhouettes and a thick arrow; exaggerate only the changed dimension. Draw the effective-target icon lower-left and opportunity-cost icon lower-right using distinct outlined shapes.

- [x] **Step 6: Type-check, run tests, and commit**

Run:

```powershell
npx vitest run tests/domain/GrowthPreviewPlanner.test.ts tests/domain/GrowthRules.test.ts
npm run typecheck:cocos
```

Commit only task files with message `feat: preview visible growth consequences`.

### Task 5: Full Regression, Builds and Visual QA

**Files:**
- Modify: `tools/capture-web.mjs`
- Modify: `docs/progress.md`
- Modify: `docs/memory/2026-08-10.md`
- Modify: `docs/reviews/010-player-action-visual-feedback-critique.md`

**Interfaces:**
- Capture output adds only bounded, read-only fields needed to prove FTUE stage, build beacon state and growth overlay visibility.

- [x] **Step 1: Run full automated verification**

Run `npm test -- --reporter=dot`, art-tool tests, art validations, and both type checks. Every command must exit 0.

- [x] **Step 2: Run bounded stress tests**

Run: `npm run test:stress`

Expected: two-player and four-player 900-second matches remain bounded, event history remains capped, and final snapshots remain immutable.

- [x] **Step 3: Build all release targets**

Run Web, two-player WeChat and four-player WeChat builds, then the WeChat package validator. Every target must pass package gates.

- [x] **Step 4: Capture five visual states**

Write:

- `.artifacts/qa/2026-08-10-feedback-ftue.png`
- `.artifacts/qa/2026-08-10-feedback-risk.png`
- `.artifacts/qa/2026-08-10-feedback-build.png`
- `.artifacts/qa/2026-08-10-feedback-growth.png`
- `.artifacts/qa/2026-08-10-feedback-assault-4p.png`

Reject and iterate if more than one P0 primary target is visible; bottom-right elements overlap; formula glyphs remain; growth cards lack before/after and two bottom icons; or runtime/audio/animation error arrays are non-empty.

- [x] **Step 5: Update durable evidence**

Mark only automated and screenshot-backed checks complete in `010`. Keep 5-person and target-device checks open. Update progress and daily memory with exact evidence.

- [x] **Step 6: Verify diffs and commit**

Run `node --check tools/capture-web.mjs` and targeted `git diff --check`. Commit only plan files with message `docs: record action feedback verification`.
