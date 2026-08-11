# Gameplay Experience P0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复队伍锁定偏置，并把技能、撤退、核心受击和战略机会转成触屏上可立即理解的反馈。

**Architecture:** 所有决策先落在无 Cocos 依赖的纯 TypeScript 规划器；`LocalMatchSimulation` 只产生权威状态和低频事件，`BattleHud` 只消费规划结果。平衡诊断通过构造选项进入模拟，不进入正式 URL。

**Tech Stack:** Cocos Creator 3.8.x、TypeScript、Vitest、现有 Edge/CDP 截图与 Cocos CLI 构建工具。

**Execution Status:** 2026-08-10 已按 7 个任务完成；最终证据与仍未完成的外部 Gate 见文末“执行收口”。

## Global Constraints

- 保持自动采集、自动投放、固定工地、自动战斗和核心淘汰规则。
- 微信小游戏为首发平台；HUD 保持 1280×720 参考分辨率、36 单位安全边、88×88 主按钮。
- 重复单位继续使用对象池；不新增逐单位昂贵 AI。
- 当前工作区有 624 项前序/用户改动，所有编辑必须限定在计划文件；不暂存、不提交、不清理无关文件。
- 每个生产行为先写失败测试并观察 RED，再写最小实现。

---

### Task 1: 公平目标分配与诊断入口

**Files:**
- Create: `assets/scripts/domain/MonsterTargetAllocator.ts`
- Create: `assets/scripts/domain/MonsterTargetAllocator.ts.meta`
- Create: `tests/domain/MonsterTargetAllocator.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `tools/run-balance-matrix.ts`
- Modify: `assets/scripts/domain/BalanceMatrix.ts`
- Modify: `tests/domain/BalanceMatrix.test.ts`

**Interfaces:**
- Produces: `allocateMonsterTarget(seed: number, ordinal: number, activeTeamIds: readonly TeamId[]): TeamId`.
- Produces: `spawnRotation?: 0 | 1 | 2 | 3` and `botPersonalities?: Partial<Record<TeamId, BotPersonality>>` constructor diagnostics.
- Produces: balance samples containing `spawnSlot`.

- [ ] Write tests proving 31 targets differ by at most one, a single target rotates with seed, and empty teams throw.
- [ ] Run `npx vitest run tests/domain/MonsterTargetAllocator.test.ts`; expected FAIL because module is missing.
- [ ] Implement the allocator and wire one global ordinal through `spawnWave`; remove team-specific final-collapse base damage.
- [ ] Add simulation tests proving spawn rotation changes home/building slots without changing team identity and personality overrides are observable through decisions/report samples.
- [ ] Run targeted simulation and balance tests; expected PASS.
- [ ] Extend the report with spawn-slot buckets and a fairness spread summary; do not expose options through `QaMode`.

### Task 2: 技能与归城按钮语义

**Files:**
- Create: `assets/scripts/domain/AbilityPresentationPlanner.ts`
- Create: `assets/scripts/domain/AbilityPresentationPlanner.ts.meta`
- Create: `tests/domain/AbilityPresentationPlanner.test.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`

**Interfaces:**
- Produces: `planAbilityButtons(player): { skill: AbilityButtonPlan; retreat: AbilityButtonPlan }`.
- `AbilityButtonPlan` contains a two-line `label`, semantic `state`, and short `hint`.

- [ ] Write table tests for locked/equipment/body/army/economy/territory skill states and ready/charging/traveling/cooldown retreat states.
- [ ] Run the test and confirm RED because the planner is missing.
- [ ] Implement literal route names `神兵/神躯/军势/灵运/城域` and retreat labels `归城/可用|蓄力|疾返|N秒`.
- [ ] Replace `BattleHud.updateAbilityButtons` ternaries with the planner while retaining 88×88 hit areas.
- [ ] Run planner, HUD layout and Cocos typecheck tests.

### Task 3: 核心受击与操作因果

**Files:**
- Create: `assets/scripts/domain/CombatCausalityPlanner.ts`
- Create: `assets/scripts/domain/CombatCausalityPlanner.ts.meta`
- Create: `tests/domain/CombatCausalityPlanner.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/domain/FeedbackCuePlanner.ts`
- Modify: `assets/scripts/presentation/feedback/FeedbackController.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`
- Modify: `tests/domain/FeedbackCuePlanner.test.ts`

**Interfaces:**
- Adds bounded event code `CORE_DAMAGED` with target team, source/target IDs, crossed percentage in `value`, and positions.
- Produces: `planCombatCausality(events, localTeamId, now, players): CombatCausalityPlan | null`.

- [ ] Write failing planner tests for local core hit by妖潮/敌方、skill target count, retreat interruption and expiration after 2.4 seconds.
- [ ] Write failing simulation test proving 75/50/25 crossings emit exactly three events rather than per-tick spam.
- [ ] Centralize core damage in a helper that emits only newly crossed bands.
- [ ] Consume the planner ahead of generic event text and add a medium core-damage feedback cue.
- [ ] Run causality, feedback, simulation and stress tests.

### Task 4: 小地图有限战略信号

**Files:**
- Create: `assets/scripts/domain/StrategicSignalPlanner.ts`
- Create: `assets/scripts/domain/StrategicSignalPlanner.ts.meta`
- Create: `tests/domain/StrategicSignalPlanner.test.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`

**Interfaces:**
- Produces: `planStrategicSignals(snapshot, localTeamId): readonly StrategicSignal[]`.
- Signal kinds: `cracked-core`, `under-siege`, `loaded-carrier`.

- [ ] Write tests for threshold boundaries, one-signal-per-enemy priority, eliminated filtering and no exact values.
- [ ] Run tests and confirm RED.
- [ ] Implement pure selection using core ratio ≤50%, at least three nearby monsters or a nearby boss/siege, and carry ratio ≥65%.
- [ ] Draw split-diamond, inward-triangle and notched-bag glyphs beside existing minimap markers.
- [ ] Run planner, HUD layout and Cocos typecheck tests.

### Task 5: Boss 安全入场

**Files:**
- Create: `assets/scripts/domain/MonsterSpawnPlanner.ts`
- Create: `assets/scripts/domain/MonsterSpawnPlanner.ts.meta`
- Create: `tests/domain/MonsterSpawnPlanner.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`

**Interfaces:**
- Produces: `planMonsterSpawnPosition(direction, archetype, index, count): WorldPoint`.

- [ ] Write failing tests proving north/south/east/west Boss positions avoid central HUD lanes and normal monsters preserve current edge positions.
- [ ] Implement safe Boss lanes with matching logical/presentation coordinates.
- [ ] Replace private `spawnPosition` calls and remove the old helper.
- [ ] Run spawn, threat-warning, simulation and stress tests.

### Task 6: 追赶机制固定遥测

**Files:**
- Create: `assets/scripts/domain/CatchupTelemetry.ts`
- Create: `assets/scripts/domain/CatchupTelemetry.ts.meta`
- Create: `tests/domain/CatchupTelemetry.test.ts`
- Modify: `assets/scripts/domain/PlaytestTelemetry.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/domain/PlaytestReport.ts`
- Modify: `assets/scripts/domain/BalanceMatrix.ts`
- Modify: `tools/run-balance-matrix.ts`

**Interfaces:**
- Per team: `activations`, `activeSeconds`, `bonusMaterialCollected`, `everActivated`.

- [ ] Write failing transition/accumulation tests with hand-derived literal totals.
- [ ] Implement bounded immutable telemetry updates; count bonus only for world material.
- [ ] Expose aggregate fields in QA report and balance samples without event history.
- [ ] Run telemetry, report, matrix and simulation tests.

### Task 7: 全量验收与台账收口

**Files:**
- Modify: `docs/reviews/012-producer-game-design-critique.md`
- Modify: `docs/progress.md`
- Modify: `docs/memory/2026-08-10.md`
- Generate ignored artifacts: `.artifacts/balance/latest.*`, `.artifacts/qa/gameplay-p0-*.png`

- [ ] Run `npm test`, `npm run test:stress`, both TypeScript checks, art-tool tests and both art validators.
- [ ] Run `npm run report:balance`; compare target, spawn, personality and route spreads against the prior report without hiding remaining skew.
- [ ] Build Web, WeChat 2P and WeChat 4P; run the independent package validator.
- [ ] Capture FTUE, GrowthChoice, wave-5 Assault and Finished; require `errors=[]` and `animationFallbacks=[]`.
- [ ] Inspect screenshots for ability semantics, core causality, minimap shapes and north Boss visibility.
- [ ] Update review/progress/memory with implementation evidence and keep 5-person/target-device/compliance Gates unchecked.
- [ ] Run `git diff --check` and report only scoped changes; do not stage or commit the dirty worktree.

## 执行收口

- Task 1–6 的纯规则、模拟接线、HUD 消费、固定遥测与回归测试均已实现。
- Task 7 的自动化、压力测试、平衡矩阵、三端构建、包体验证和四类截图已完成；最终精确结果回写 `docs/reviews/012-producer-game-design-critique.md`、`docs/progress.md` 与 `docs/memory/2026-08-10.md`。
- 计划中的复选框保留为执行时的 TDD 顺序记录，不代表外部发布 Gate；5 人、目标设备、合规与实时多人没有被标记完成。
