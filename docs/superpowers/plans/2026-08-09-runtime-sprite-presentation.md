# Runtime Sprite Presentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add deterministic facing/action snapshots, load the Cocos art bundle, and replace hero/squad/monster geometry with pooled animated sprites while preserving a safe graybox fallback.

**Architecture:** Pure TypeScript owns facing and action-state data; Cocos presentation only resolves animations and frames. `RuntimeArtCatalog` loads an `art` Asset Bundle asynchronously and maps stable asset IDs to SpriteFrames. `PooledSpriteActor` consumes snapshot state without owning AI or combat rules. `BattleView` selects sprite or Graphics presenter through one feature flag.

**Tech Stack:** Cocos Creator 3.8.8, TypeScript, Vitest, Sprite, SpriteFrame, Asset Bundle, existing `CocosNodePool`.

## Global Constraints

- Execute only after all AD-001–008 entries are approved.
- Game rules remain pure TypeScript and independent of Cocos APIs.
- Do not change monster or Bot target selection in this plan.
- All repeated actors use object pools; no `instantiate`/`destroy` loop per frame.
- Animation coordinates may interpolate, but static-image translation cannot replace frame animation.
- Missing bundles, manifests, frames, or actions must fall back to existing Graphics without ending the match.
- Low-quality mode may reduce decorative frames but must preserve anticipation, contact, and danger frames.

---

### Task 1: Deterministic facing and action-state contract

**Files:**
- Create: `assets/scripts/domain/PresentationState.ts`
- Create: `tests/domain/PresentationState.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Test: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Produces: `Facing`, `ActorAction`, `deriveFacing`, `resolveLocomotionAction`.
- Extends: `LocalPlayerSnapshot` and `LocalMonsterSnapshot` with `facing`, `actionState`, and `actionStartedAt`.

- [ ] **Step 1: Write failing pure-domain tests**

```ts
import { describe, expect, it } from 'vitest';
import { deriveFacing, resolveLocomotionAction } from '../../assets/scripts/domain/PresentationState';

describe('presentation state', () => {
  it('uses the dominant movement axis and keeps fallback while stationary', () => {
    expect(deriveFacing({ x: 0, y: 0 }, { x: 8, y: 2 }, 'down')).toBe('right');
    expect(deriveFacing({ x: 0, y: 0 }, { x: 1, y: 5 }, 'left')).toBe('up');
    expect(deriveFacing({ x: 2, y: 2 }, { x: 2, y: 2 }, 'left')).toBe('left');
  });

  it('does not report idle while position changed', () => {
    expect(resolveLocomotionAction({ x: 0, y: 0 }, { x: 0, y: -1 })).toBe('move');
    expect(resolveLocomotionAction({ x: 3, y: 4 }, { x: 3, y: 4 })).toBe('idle');
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- PresentationState`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement the exact contract**

```ts
export type Facing = 'down' | 'left' | 'right' | 'up';
export type ActorAction =
  | 'idle' | 'move' | 'attack' | 'hurt' | 'defeat' | 'respawn' | 'dissolve' | 'quake';

export interface PresentationPoint {
  readonly x: number;
  readonly y: number;
}

export function deriveFacing(previous: PresentationPoint, current: PresentationPoint, fallback: Facing): Facing {
  const dx = current.x - previous.x;
  const dy = current.y - previous.y;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'up' : 'down';
}

export function resolveLocomotionAction(previous: PresentationPoint, current: PresentationPoint): ActorAction {
  return Math.hypot(current.x - previous.x, current.y - previous.y) >= 0.001 ? 'move' : 'idle';
}
```

- [ ] **Step 4: Store presentation state in mutable players/monsters**

Add `facing: Facing`, `actionState: ActorAction`, `actionStartedAt: number`, `actionStateUntil: number`, and `previousPosition: WorldPoint`. Use exact presentation locks: hero/ordinary-monster attack `0.6s`, siege/elite attack `0.8s`, Boss attack `0.8s`, Boss quake `1.2s`, hurt `0.2s`; defeat/dissolve remain until removal and respawn remains until the hero becomes active. When a finite lock expires, return to `move` or `idle` from position delta. Emit facing/action/start fields in snapshots, but keep `actionStateUntil` mutable-only. Do not calculate state from render frame rate.

- [ ] **Step 5: Extend simulation assertions**

```ts
expect(after.facing).toBe('right');
expect(after.actionState).toBe('move');
expect(after.actionStartedAt).toBeGreaterThanOrEqual(0);
```

Run:

```powershell
npm test -- PresentationState LocalMatchSimulation
npm run typecheck:domain
```

Expected: PASS.

- [ ] **Step 6: Commit state contract**

```powershell
git add assets/scripts/domain/PresentationState.ts assets/scripts/simulation/LocalMatchSimulation.ts tests/domain/PresentationState.test.ts tests/domain/LocalMatchSimulation.test.ts
git commit -m "feat: expose deterministic actor presentation state"
```

### Task 2: Runtime art manifest and validation

**Files:**
- Create: `assets/scripts/presentation/art/ArtManifest.ts`
- Create: `assets/scripts/presentation/art/RuntimeArtCatalog.ts`
- Create: `assets/art/runtime/manifests/art-manifest.json`
- Create: `tests/domain/ArtManifest.test.ts`
- Modify: `tsconfig.test.json`

**Interfaces:**
- Produces: `SpriteAnimationDefinition`, `ActorVisualDefinition`, `validateRuntimeArtManifest`.
- `RuntimeArtCatalog.getAnimation(assetId, action, facing)` returns a definition or `null`.

- [ ] **Step 1: Write failing manifest tests**

```ts
import { describe, expect, it } from 'vitest';
import { validateRuntimeArtManifest } from '../../assets/scripts/presentation/art/ArtManifest';

const animation = {
  action: 'move', facing: 'down', fps: 10, loop: true,
  frames: ['mon_melee_001_move_down_00', 'mon_melee_001_move_down_01'],
};

it('rejects missing frames, invalid fps, and duplicate action/facing pairs', () => {
  const errors = validateRuntimeArtManifest({
    version: 1,
    actors: [{ assetId: 'MON-MELEE-001', anchor: { x: 0.5, y: 0 }, animations: [animation, animation] }],
  });
  expect(errors).toContain('duplicate animation: MON-MELEE-001/move/down');
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- ArtManifest`

Expected: FAIL because `ArtManifest.ts` does not exist.

- [ ] **Step 3: Implement manifest types**

```ts
export interface SpriteAnimationDefinition {
  readonly action: ActorAction;
  readonly facing: Facing;
  readonly fps: number;
  readonly loop: boolean;
  readonly frames: readonly string[];
}

export interface ActorVisualDefinition {
  readonly assetId: string;
  readonly anchor: { readonly x: number; readonly y: number };
  readonly animations: readonly SpriteAnimationDefinition[];
}

export interface RuntimeArtManifest {
  readonly version: 1;
  readonly actors: readonly ActorVisualDefinition[];
}
```

Validation must reject duplicate actor IDs, duplicate action/facing pairs, empty frame lists, non-finite FPS, FPS outside `1..30`, anchors outside `0..1`, and non-version-1 manifests.

- [ ] **Step 4: Seed a valid manifest with P1 actor keys**

Create definitions for `HERO-BLUE`, `SQUAD-001`–`SQUAD-004`, `MON-MELEE-001`–`MON-BOSS-001`. Frame names must follow 002 naming and may point to graybox fixture frames until their approved runtime PNGs land.

- [ ] **Step 5: Test and commit**

```powershell
npm test -- ArtManifest
npm run typecheck:domain
git add assets/scripts/presentation/art assets/art/runtime/manifests tests/domain/ArtManifest.test.ts tsconfig.test.json
git commit -m "feat: define runtime art manifest contract"
```

### Task 3: Asset Bundle loader with explicit failure state

**Files:**
- Create: `assets/scripts/presentation/art/ArtBundleLoader.ts`
- Modify: `assets/scripts/presentation/Boot.ts`
- Modify: `assets/scripts/presentation/Boot.ts.meta` only if Cocos updates import metadata
- Create: `assets/art.meta` through Cocos Editor with bundle name `art`

**Interfaces:**
- Produces: `ArtBundleLoadResult = { ok: true; catalog: RuntimeArtCatalog } | { ok: false; error: string }`.
- `Boot` starts the match after load succeeds or immediately with graybox after load fails.

- [ ] **Step 1: Implement the bundle loader**

```ts
import { assetManager, JsonAsset, SpriteFrame } from 'cc';

export function loadArtBundle(done: (result: ArtBundleLoadResult) => void): void {
  assetManager.loadBundle('art', (bundleError, bundle) => {
    if (bundleError || bundle === null) {
      done({ ok: false, error: bundleError?.message ?? 'art bundle missing' });
      return;
    }
    bundle.load('runtime/manifests/art-manifest', JsonAsset, (manifestError, manifestAsset) => {
      if (manifestError || manifestAsset === null) {
        done({ ok: false, error: manifestError?.message ?? 'art manifest missing' });
        return;
      }
      bundle.loadDir('runtime', SpriteFrame, (frameError, frames) => {
        if (frameError) done({ ok: false, error: frameError.message });
        else done({ ok: true, catalog: RuntimeArtCatalog.from(manifestAsset.json, frames) });
      });
    });
  });
}
```

- [ ] **Step 2: Make Boot load asynchronously without a blank screen**

Create the existing graybox `BattleView` immediately. When the bundle succeeds, call `battleView.setArtCatalog(catalog)`; on failure retain graybox and expose the error on `__SHANHAI_QA__.artError`.

- [ ] **Step 3: Run Cocos typecheck and both builds**

```powershell
npm run typecheck:cocos
npm run build:cocos:web
npm run build:cocos:wechat
```

Expected: all commands exit 0; removing the bundle produces a playable graybox build with `artError` populated.

- [ ] **Step 4: Commit loader**

```powershell
git add assets/scripts/presentation/art/ArtBundleLoader.ts assets/scripts/presentation/Boot.ts assets/art.meta
git commit -m "feat: load production art bundle with graybox fallback"
```

### Task 4: Pooled sprite actor

**Files:**
- Create: `assets/scripts/presentation/art/PooledSpriteActor.ts`
- Create: `assets/scripts/presentation/art/AnimationFrameResolver.ts`
- Create: `tests/domain/AnimationFrameResolver.test.ts`

**Interfaces:**
- `resolveFrame(definition, actionStartedAt, now): string` is pure and deterministic.
- `PooledSpriteActor.configure(state, definition, now)` sets position, scale, sprite frame, anchor, and flip state without allocation-heavy array creation.

- [ ] **Step 1: Write failing frame-resolution tests**

```ts
it('loops move and clamps non-looping defeat to its final frame', () => {
  expect(resolveFrame({ fps: 10, loop: true, frames: ['a', 'b'] }, 0, 0.25)).toBe('a');
  expect(resolveFrame({ fps: 10, loop: false, frames: ['a', 'b'] }, 0, 1)).toBe('b');
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- AnimationFrameResolver`

Expected: FAIL because the resolver does not exist.

- [ ] **Step 3: Implement pure frame selection** using `Math.floor((now - startedAt) * fps)`, modulo only for looping actions, and final-frame clamp for non-looping actions.

- [ ] **Step 4: Implement the actor node** with one cached `Sprite`, one cached `UITransform`, and no `getComponent` inside per-frame configure after construction.

- [ ] **Step 5: Test and commit**

```powershell
npm test -- AnimationFrameResolver
npm run typecheck:cocos
git add assets/scripts/presentation/art/PooledSpriteActor.ts assets/scripts/presentation/art/AnimationFrameResolver.ts tests/domain/AnimationFrameResolver.test.ts
git commit -m "feat: add pooled sprite animation actor"
```

### Task 5: Replace hero, squad, and monster geometry behind one feature flag

**Files:**
- Create: `assets/scripts/presentation/art/ActorPresenter.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/presentation/Boot.ts`
- Modify: `tests/performance/LocalMatchStress.test.ts`

**Interfaces:**
- `ActorPresenter.render(snapshot, now)` renders pooled sprite actors when catalog entries exist.
- `BattleView.setArtCatalog(catalog)` enables art per asset; missing entries remain Graphics.
- QA bridge exposes `artMode: 'graybox' | 'partial' | 'full'` and sprite pool counts.

- [ ] **Step 1: Add QA expectations** for bounded sprite pools: monster sprite count `<= 80`, squad sprite count `<= 80`, and no growth after a finished match is rendered repeatedly.

- [ ] **Step 2: Implement hero/monster/squad asset mapping**

```ts
const MONSTER_ASSET: Readonly<Record<MonsterArchetype, string>> = {
  melee: 'MON-MELEE-001', ranged: 'MON-RANGED-001', siege: 'MON-SIEGE-001',
  elite: 'MON-ELITE-001', boss: 'MON-BOSS-001',
};
```

Melee visual variants 002/003 are selected deterministically from monster ID modulo 3, never randomly per frame.

- [ ] **Step 3: Retain Graphics fallback per individual actor** so partial asset batches can be tested without blank nodes.

- [ ] **Step 4: Verify all code and builds**

```powershell
npm test
npm run typecheck:domain
npm run typecheck:cocos
npm run build:cocos:web
npm run build:cocos:wechat
npm run build:cocos:wechat4
```

Expected: all commands pass; `?autoplay=1&fast=1` reaches a result in graybox and partial-art modes.

- [ ] **Step 5: Commit runtime presentation**

```powershell
git add assets/scripts/presentation tests/performance/LocalMatchStress.test.ts
git commit -m "feat: render pooled animated production sprites"
```
