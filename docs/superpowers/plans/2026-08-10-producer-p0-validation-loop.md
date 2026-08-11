# 制作人 P0 验证闭环 Implementation Plan
> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让本地 Bot MVP 具备同规则对手、可对照局长、可重复平衡报告、清楚成长反制和可导出真人玩测证据。

**Architecture:** 所有新决策进入纯 TypeScript 规划器和聚合器，`LocalMatchSimulation` 只调用现有公开规则 API，Cocos UI 只消费稳定快照。实验参数必须显式 QA 才生效，正式默认行为保持不变。

**Tech Stack:** Cocos Creator 3.8.8、TypeScript、Vitest、Node.js、PowerShell、微信小游戏构建链。

## Global Constraints

- 保持自动采集、自动投放、自动建设和自动战斗。
- Bot 不获得玩家不可用的伤害、资源、视野或冷却特权。
- 正式入口默认 `standard`，实验 URL 只接受 `qa=1`。
- 重复单位继续使用对象池；不增加逐士兵 AI。
- 不生成真人玩测结果，不把 Bot 数据称为留存或好玩度数据。
- 所有行为改动先失败测试、再最小实现。

---

### Task 1: Bot 人格化成长决策

**Files:**
- Create: `assets/scripts/domain/BotTacticalPlanner.ts`
- Create: `assets/scripts/domain/BotTacticalPlanner.ts.meta`
- Create: `tests/domain/BotTacticalPlanner.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`

**Interfaces:**
- Produces: `chooseBotGrowthRoute(input): BotGrowthDecision | null`
- Consumes: `GrowthChoice[]`、Bot personality、下一波 threat 与当前 GrowthLevels。

- [ ] 写失败测试：经济人格优先经济/领地，掠夺人格优先装备/军团，且只能返回候选路线。
- [ ] 运行 `npm test -- --run tests/domain/BotTacticalPlanner.test.ts`，确认因模块缺失失败。
- [ ] 实现确定性评分、字典序平局和有限原因枚举。
- [ ] 将 `prepareGrowthChoices()` 的 Bot 第一张选择替换为规划结果。
- [ ] 运行规划器与 `LocalMatchSimulation` 回归测试。

### Task 2: Bot 同规则技能与撤退

**Files:**
- Modify: `assets/scripts/domain/BotTacticalPlanner.ts`
- Modify: `tests/domain/BotTacticalPlanner.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Produces: `shouldBotActivateSkill(input): boolean`、`shouldBotRetreat(input): boolean`
- Consumes: 当前阶段、生命/携带比例、距离、冷却、技能有效目标和基地状态。

- [ ] 写失败测试：技能只在有价值时使用；低血或高携带远离基地时撤退；Assault 守城不因满包误撤。
- [ ] 运行目标测试确认缺少函数/行为而失败。
- [ ] 在模拟中增加 0.25 秒 Bot 战术 Tick，调用现有 `activateSkill()` 与 `requestRetreat()`。
- [ ] 增加遥测断言，证明 Bot 产生 `ACTIVE_SKILL` 和 `RETREAT_*` 事件且遵守冷却/打断。
- [ ] 运行完整 LocalMatchSimulation 与压力测试。

### Task 3: 标准/紧凑局长实验

**Files:**
- Create: `assets/scripts/domain/PaceProfile.ts`
- Create: `assets/scripts/domain/PaceProfile.ts.meta`
- Create: `tests/domain/PaceProfile.test.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts`
- Modify: `assets/scripts/presentation/Boot.ts`
- Modify: `tests/domain/LocalMatchSimulation.test.ts`

**Interfaces:**
- Produces: `type PaceProfile = 'standard' | 'compact'`、`paceProfileScale(profile)`、`parseQaPaceProfile(value, qaEnabled)`。

- [ ] 写失败测试：standard=1、compact=0.72、非法值/正式入口回退 standard。
- [ ] 运行测试确认模块缺失失败。
- [ ] 将倍率接入 MatchDirector 所有阶段；保留 `phaseDurationScale` 乘法语义。
- [ ] 在 Boot 只读显式 QA 查询参数并传入模拟。
- [ ] 增加四方 compact 完局时长区间测试和 standard 回归测试。

### Task 4: 多种子平衡矩阵

**Files:**
- Create: `assets/scripts/domain/BalanceMatrix.ts`
- Create: `assets/scripts/domain/BalanceMatrix.ts.meta`
- Create: `tests/domain/BalanceMatrix.test.ts`
- Create: `tests/performance/BalanceMatrixReport.test.ts`
- Modify: `package.json`

**Interfaces:**
- Produces: `aggregateBalanceRuns(runs): BalanceMatrixReport`；脚本 `npm run report:balance`。

- [ ] 写失败测试：完成/未完成分开，P50/P90 正确，路线/人格/胜率不产生 NaN。
- [ ] 运行测试确认模块缺失失败。
- [ ] 实现固定形状运行样本与聚合报告。
- [ ] 用真实模拟运行 100 个确定性种子，输出 `.artifacts/balance/latest.json` 与 `latest.md`。
- [ ] 加入边界断言：无未完成局、事件≤100、威胁达到 7。

### Task 5: 成长反制与机会成本

**Files:**
- Modify: `assets/scripts/domain/GrowthPreviewPlanner.ts`
- Modify: `tests/domain/GrowthPreviewPlanner.test.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`

**Interfaces:**
- Produces: `effectiveAgainst`、`sacrifice`、`decisionGlyphs` 固定枚举字段。

- [ ] 写失败测试：五路线在不同下一波 threat 下输出有效目标和互斥放弃项。
- [ ] 运行测试确认新字段缺失失败。
- [ ] 实现纯规划字段，不把 Cocos 类型引入领域层。
- [ ] 卡片底部用实线目标/缺口放弃图标与最多四字短标签绘制。
- [ ] 运行 1280×720 GrowthChoice 截图，检查三卡无遮挡且灰阶依赖形状可辨。

### Task 6: QA 玩测报告导出

**Files:**
- Create: `assets/scripts/domain/PlaytestReport.ts`
- Create: `assets/scripts/domain/PlaytestReport.ts.meta`
- Create: `tests/domain/PlaytestReport.test.ts`
- Modify: `assets/scripts/presentation/Boot.ts`
- Modify: `tools/capture-web.mjs`
- Modify: `docs/playtest-results-template.md`

**Interfaces:**
- Produces: `createPlaytestReport(snapshot, paceProfile)`；QA Bridge `exportPlaytestReport()`；`CAPTURE_REPORT_PATH`。

- [ ] 写失败测试：报告固定形状、有首次事件/累计量/路线/建筑/局长/赢家，无输入轨迹和个人信息。
- [ ] 运行测试确认模块缺失失败。
- [ ] 实现报告并只在显式 QA Bridge 暴露。
- [ ] 截图工具按环境变量写 JSON，未设置时行为不变。
- [ ] 更新玩测模板说明导入报告但仍需主持观察。

### Task 7: 全量验证与台账回填

**Files:**
- Modify: `docs/reviews/012-producer-game-design-critique.md`
- Modify: `docs/progress.md`
- Modify: `docs/memory/2026-08-10.md`

- [ ] 运行 `npm test`、`npm run test:stress`、`npm run report:balance`。
- [ ] 运行美术工具、台账、运行时契约和双类型检查。
- [ ] 构建 Web、微信双人、微信四方并验证包体。
- [ ] 截取 standard FTUE、compact Finished、GrowthChoice 和四方 Assault；确认错误数组为空。
- [ ] 回填完成项、平衡证据与仍不可替代的 5 人/真机 Gate。
- [ ] 运行 `git diff --check`，只报告本轮明确文件，不吞并既有脏改动。
