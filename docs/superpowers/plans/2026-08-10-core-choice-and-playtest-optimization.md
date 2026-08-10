# Core Choice and Playtest Optimization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在不增加手动交互复杂度的前提下，完成玩测行为记录、无文字 FTUE、风险可视化、位置型建设优先级、追赶供给、Bot 妖潮策略和结算复盘。

**Architecture:** 所有新规则进入独立纯 TypeScript 模块，由 `LocalMatchSimulation` 组合为快照；Cocos 表现层只读取快照绘制。Telemetry 使用固定里程碑与计数结构，禁止无界事件存储；视觉遵循现有 `BattleView/BattleHud/ResultPanel` 与无障碍设置。

**Tech Stack:** Cocos Creator 3.8.8、TypeScript、Vitest、Node.js、现有 Cocos CLI/Edge CDP 验收脚本。

## Global Constraints

- 保留自动采集、自动投放、自动建设、自动战斗、固定工地与核心淘汰。
- 不新增菜单建造、拖拽摆放、资源点击、多人倍速或第三资源。
- 微信小游戏优先；新增集合、事件与表现节点必须有界。
- 逻辑与表现分离；每项行为先写失败测试，再写最小实现。
- 真人理解、留存与爆款结论保持待验证。

---

### Task 1: Bounded Playtest Telemetry and Correct Test Entry

**Files:**
- Create: `assets/scripts/domain/PlaytestTelemetry.ts`
- Create: `assets/scripts/domain/PlaytestTelemetry.ts.meta`
- Create: `tests/domain/PlaytestTelemetry.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/presentation/Boot.ts`
- Modify: `tools/capture-web.mjs`
- Modify: `docs/playtest-script.md`

**Interfaces:**
- Produces: `PlaytestTelemetry`, `PlaytestTelemetrySnapshot`, `createPlaytestTelemetry(teamIds)`, `recordPlaytestEvent(state, event)`.
- `LocalMatchSnapshot.playtestTelemetry` is consumed by FTUE, result insights and QA capture.

- [ ] **Step 1: Write the failing telemetry tests**

Test that the first timestamp is immutable, totals accumulate, all structures have fixed keys, and irrelevant events do not grow arrays:

```ts
const initial = createPlaytestTelemetry(['blue', 'red']);
const after = recordPlaytestEvent(initial, event('COLLECT', 3, 'blue', 4));
const repeated = recordPlaytestEvent(after, event('COLLECT', 5, 'blue', 6));
expect(repeated.milestones.blue.firstCollectSeconds).toBe(3);
expect(repeated.totals.blue.collected).toBe(10);
expect(Object.keys(repeated.totals)).toEqual(['blue', 'red', 'amber', 'violet']);
```

- [ ] **Step 2: Run the targeted test and confirm RED**

Run: `npm test -- --run tests/domain/PlaytestTelemetry.test.ts`

Expected: module/function not found.

- [ ] **Step 3: Implement the fixed-shape reducer**

Map event codes to milestone keys and totals. Never store raw events. Ignore teams outside the active match and events without a team where a team is required.

- [ ] **Step 4: Integrate with `LocalMatchSimulation.emit()` and snapshot**

Initialize telemetry from `teamIds`, record the fully stamped event before trimming the normal 100-event buffer, and clone fixed fields into `getSnapshot()`.

- [ ] **Step 5: Expose telemetry in explicit QA and update capture JSON**

Add readonly telemetry to `QaBridge`; do not add any mutation API. Make `capture-web.mjs` include the fixed telemetry snapshot.

- [ ] **Step 6: Fix the four-player playtest URL**

Change the script to `http://127.0.0.1:7456/?qa=1&players=4` and require confirming `teamIds` length 4 before observing a participant.

- [ ] **Step 7: Run targeted tests and both typechecks**

Run:

```powershell
npm test -- --run tests/domain/PlaytestTelemetry.test.ts tests/domain/LocalMatchSimulation.test.ts tests/domain/QaMode.test.ts
npm run typecheck:domain
npm run typecheck:cocos
```

Expected: all pass.

### Task 2: Risk Indicator and Visual FTUE Planner

**Files:**
- Create: `assets/scripts/domain/RiskIndicator.ts`
- Create: `assets/scripts/domain/RiskIndicator.ts.meta`
- Create: `assets/scripts/domain/FtueCuePlanner.ts`
- Create: `assets/scripts/domain/FtueCuePlanner.ts.meta`
- Create: `tests/domain/RiskIndicator.test.ts`
- Create: `tests/domain/FtueCuePlanner.test.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`

**Interfaces:**
- `deriveRiskIndicator(input): { droppedAmount, returnSeconds, severity }`.
- `planFtueCue(snapshot): { stage, target } | null` with stages `resource`, `home`, `building`.

- [ ] **Step 1: Write failing tests for risk math**

Cover empty bag, distance inside deposit radius, safe gather, caution and danger. Use `moveSpeed=215`, `depositRadius=108`, `safetySeconds=1.5`.

- [ ] **Step 2: Verify risk tests fail, then implement minimal pure math**

Run: `npm test -- --run tests/domain/RiskIndicator.test.ts` before and after implementation.

- [ ] **Step 3: Write failing FTUE stage tests**

Assert: no first collect → nearest enabled normal resource; carried resource → home; first deposit but no completion → preferred active building; first completion or elapsed >45 → null.

- [ ] **Step 4: Verify FTUE tests fail, then implement deterministic planning**

Run: `npm test -- --run tests/domain/FtueCuePlanner.test.ts` before and after implementation.

- [ ] **Step 5: Render risk with symbols and color, not prose**

In `BattleHud`, add a small risk label next to the carried strip (`−N  ↩Ns`) and draw backpack outline/return arrow in safe gold, caution orange or danger red. Retain detailed prose only when `showInteractionText=true`.

- [ ] **Step 6: Render world-space FTUE arrows**

In `BattleView.drawWorld`, draw one thick arrow from blue player to cue target and two target rings. Pulse only when motion is enabled; use a static double ring otherwise. Remove the default “采集·投放·战斗全自动” line, retaining “拖动移动” for five seconds.

- [ ] **Step 7: Run targeted and Cocos type tests**

Run:

```powershell
npm test -- --run tests/domain/RiskIndicator.test.ts tests/domain/FtueCuePlanner.test.ts
npm run typecheck:cocos
```

### Task 3: Proximity Build Priority

**Files:**
- Create: `assets/scripts/domain/BuildPriority.ts`
- Create: `assets/scripts/domain/BuildPriority.ts.meta`
- Create: `tests/domain/BuildPriority.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- `selectNearbyBuildPriority(position, ownSites, radius, current): BuildingType`.
- `sortBuildSitesByPriority(sites, preferred): BuildSiteState[]`.
- `LocalPlayerSnapshot.buildPriority` and event `BUILD_PRIORITY_CHANGED`.

- [ ] **Step 1: Write failing pure tests**

Assert enemy sites cannot select, nearest own site within 62 selects, outside radius preserves current, and sorting puts the preferred unfinished site first without dropping other sites.

- [ ] **Step 2: Verify RED and implement pure functions**

Run: `npm test -- --run tests/domain/BuildPriority.test.ts` before and after code.

- [ ] **Step 3: Write failing simulation integration test**

Move blue into the barracks zone, update once, assert `buildPriority==='barracks'`, event emitted once, and stored resource funds barracks before tower.

- [ ] **Step 4: Integrate selection before deposits/building updates**

Initialize blue=tower, red/violet=barracks, amber=territoryMarker. Reorder only the active-site selection; preserve automatic transfer and slot limits. Emit only when preference changes.

- [ ] **Step 5: Draw priority beacons**

Draw small type glyphs at all blue fixed sites and a gold double ring around the active preference. Use the event label only for the change moment.

- [ ] **Step 6: Run integration and existing build tests**

Run:

```powershell
npm test -- --run tests/domain/BuildPriority.test.ts tests/domain/LocalMatchSimulation.test.ts tests/domain/BuildingEffectRules.test.ts
npm run typecheck:cocos
```

### Task 4: Non-combat Catch-up Supply

**Files:**
- Create: `assets/scripts/domain/ComebackRules.ts`
- Create: `assets/scripts/domain/ComebackRules.ts.meta`
- Create: `tests/domain/ComebackRules.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/presentation/resource/ResourceNodePresenter.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- `deriveCatchupState(contenders, teamId): { active, gatherMultiplier, reason }`.
- `LocalPlayerSnapshot.catchupActive` and `catchupGatherMultiplier` consumed by resource presentation and QA.

- [ ] **Step 1: Write failing comeback tests**

Cover one contender, tied contenders, two-level growth/build deficit, 30-point core ratio deficit, eliminated leaders, and exact `1.15` multiplier.

- [ ] **Step 2: Verify RED, implement rule, verify GREEN**

Run: `npm test -- --run tests/domain/ComebackRules.test.ts` twice around implementation.

- [ ] **Step 3: Write failing simulation integration test**

Run the deterministic four-player simulation until at least one active contender trails by the documented threshold, then assert its public snapshot exposes `catchupActive=true` and `catchupGatherMultiplier=1.15`. Separately cover the exact material-only multiplier boundary in the pure rule test; do not add production mutation or test-only state hooks.

- [ ] **Step 4: Integrate only into normal world-resource request rate**

Do not modify defeat drops, rare soul, damage, HP, build rate or center bonuses. Compute one fixed-shape catch-up record per simulation tick from current growth, completed building levels, core HP and elimination; apply its multiplier only when `sourceKind==='world' && type==='material'`.

- [ ] **Step 5: Add a bounded catch-up ring**

When blue catch-up is active, `ResourceNodePresenter` draws a static cyan outer ring only on normal world material nodes; reduced motion changes no rule.

- [ ] **Step 6: Run targeted and simulation tests**

Run: `npm test -- --run tests/domain/ComebackRules.test.ts tests/domain/LocalMatchSimulation.test.ts tests/domain/ResourceCompetitionRules.test.ts`

### Task 5: Committed Bot Intent and Assault Raid

**Files:**
- Create: `assets/scripts/domain/BotAssaultStrategy.ts`
- Create: `assets/scripts/domain/BotAssaultStrategy.ts.meta`
- Create: `tests/domain/BotAssaultStrategy.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- `chooseAssaultBotIntent(input): { action: 'defend' | 'raid'; targetId?: string }`.
- `LocalPlayerSnapshot.botIntent: BotAction | 'defend' | 'raid' | null`.

- [ ] **Step 1: Write failing strategy tests**

Assert economy always defends; raider defends below 65% own core or above 35% carry; otherwise raids the lowest-core enemy at or below 75%, tie-breaking by id.

- [ ] **Step 2: Verify RED and implement pure strategy**

Run: `npm test -- --run tests/domain/BotAssaultStrategy.test.ts` before and after implementation.

- [ ] **Step 3: Write failing commitment integration test**

Assert repeated updates inside 1.5 seconds retain the same valid gather target; exhausted target permits immediate reassessment. Assert a qualifying raider moves toward the pressured enemy during Assault.

- [ ] **Step 4: Add bounded commitment state**

Store one decision/goal/deadline per fixed team id; never append history. Warning remains defend. Assault uses pure strategy. Update snapshot intent.

- [ ] **Step 5: Draw minimap intent glyphs**

Use a shield for defend/return, arrowhead for raid, dot-ring for collect. No text labels during combat.

- [ ] **Step 6: Run Bot, simulation and pressure tests**

Run:

```powershell
npm test -- --run tests/domain/BotAssaultStrategy.test.ts tests/domain/BotDecision.test.ts tests/domain/LocalMatchSimulation.test.ts
npm run test:stress
```

### Task 6: Causal Result Insights and Authoritative Balance Docs

**Files:**
- Create: `assets/scripts/domain/ResultInsightPlanner.ts`
- Create: `assets/scripts/domain/ResultInsightPlanner.ts.meta`
- Create: `tests/domain/ResultInsightPlanner.test.ts`
- Modify: `assets/scripts/ui/ResultPanel.ts`
- Modify: `docs/11_content_and_balance.md`
- Modify: `docs/04_auto_interaction.md`
- Modify: `docs/reviews/009-game-design-player-psychology-critique.md`

**Interfaces:**
- `planResultInsights(snapshot, teamId): readonly string[]` returns exactly 1–3 short strings.

- [ ] **Step 1: Write failing insight tests**

Cover heavy defeat/drop, successful building/route, no-event safe fallback, win and loss. Assert output length never exceeds three and each string is at most 28 Chinese-visible characters.

- [ ] **Step 2: Verify RED and implement deterministic ranking**

Run: `npm test -- --run tests/domain/ResultInsightPlanner.test.ts` before and after implementation.

- [ ] **Step 3: Replace the generic result rule with insights**

Keep the existing panel and restart button. Render “本局转折” plus up to three lines; do not add navigation or tabs.

- [ ] **Step 4: Synchronize balance documentation**

Set the first-playtest baseline to tower 45 material, barracks 70 material +10 soul, territory marker 90 material +20 soul, and reference the runtime definition as authoritative for this milestone.

- [ ] **Step 5: Update review status honestly**

Mark locally implemented items as completed; leave 5-person understanding, retention and public-release conclusions pending.

- [ ] **Step 6: Run result/UI tests and typecheck**

Run:

```powershell
npm test -- --run tests/domain/ResultInsightPlanner.test.ts tests/domain/SettingsPanelLayout.test.ts
npm run typecheck:cocos
```

### Task 7: Full Verification and Visual Acceptance

**Files:**
- Modify: `tools/capture-web.mjs` only if new QA fields require serialization corrections
- Create: `.artifacts/qa/2026-08-10-optimized-*.png` (generated, not source-authored)
- Modify: `docs/progress.md`
- Modify: `docs/memory/2026-08-10.md`

**Interfaces:**
- Consumes all earlier snapshot fields and visual states.

- [ ] **Step 1: Run complete automated verification**

```powershell
npm test
npm run test:art-tools
npm run validate:art
npm run validate:art-runtime
npm run typecheck:domain
npm run typecheck:cocos
npm run test:stress
git diff --check
```

- [ ] **Step 2: Build all targets**

```powershell
npm run build:cocos:web
npm run build:cocos:wechat
npm run build:cocos:wechat4
npm run validate:wechat-package
```

- [ ] **Step 3: Capture required browser states**

Capture normal FTUE, carried-risk/home arrow, changed building priority, four-player Assault with Bot intents, Finished result insights and settings. Each JSON must have `errors=[]`, `animationFallbacks=[]`, audio errors null and fixed telemetry fields.

- [ ] **Step 4: Inspect images at full readable scale**

Reject text overlap, hidden core/clock, ambiguous priority ring, FTUE arrow covering actors, or risk indicators outside the 1280×720 safe area.

- [ ] **Step 5: Update durable state**

Record exact test counts, package sizes, screenshots, locally completed design changes and remaining human/device gates in `docs/progress.md` and the daily memory.

- [ ] **Step 6: Stop only the task-owned preview server**

Resolve port 7456 owner and terminate it only if it matches the PID started for this task.
