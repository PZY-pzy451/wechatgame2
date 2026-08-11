# 山海守界 011 美术运行态优化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan.

**Goal:** 把 `011-game-art-and-gameplay-connoisseur-critique.md` 的 P0/P1 问题落到可运行、可测试、可截图验收的游戏版本，使弱小开局、威胁来源、建设跃迁、军团成长与最终结算在 1 秒内可读。

**Architecture:** 继续保持纯 TypeScript 规则/规划器与 Cocos 表现分离。所有会影响空间、节奏和视觉语义的决策先进入纯规划器并由 Vitest 覆盖，再由 `BattleView`、`BattleHud`、`ResultPanel` 消费。贴图加工通过 `tools/art/process_art.py` 的可重复命令完成，不手工破坏运行时资源。

**Tech Stack:** Cocos Creator 3.8.8、TypeScript、Vitest、Python 3、Pillow、pytest、PowerShell、微信小游戏构建链。

## Global Constraints

- 保持自动采集、自动投放、自动建设、自动战斗，不引入额外点击负担。
- 不把纯换色当作升级；初/中/后期必须同时改变轮廓、体积和构成。
- 运行时阵营色不变：我方蓝/金、敌对玩家红/橙、妖潮紫/暗红、资源绿/金。
- 重复单位继续走对象池；军团仍是一个逻辑实体加多 Sprite 表现。
- 每个行为改动必须先出现失败测试，再做最小实现并运行相关回归。
- 对现有脏工作树中的二进制贴图，处理前复制到 `art_source/rejected/2026-08-10-runtime-contaminated/`，只覆盖清单中的明确目标。

---

### Task 1: 修复多阶段建筑切片污染

**Files:**
- Modify: `tests/tools/test_process_art.py`
- Modify: `tools/art/process_art.py`
- Modify: `assets/art/runtime/buildings/bld_core_001_frame_000.png`
- Modify: `assets/art/runtime/buildings/bld_core_001_frame_001.png`
- Modify: `assets/art/runtime/buildings/bld_barracks_001_frame_000.png`
- Modify: `assets/art/runtime/buildings/bld_barracks_001_frame_001.png`
- Modify: `assets/art/runtime/buildings/bld_barracks_001_frame_002.png`
- Modify: `assets/art/runtime/buildings/bld_tower_001_frame_000.png`
- Modify: `assets/art/runtime/buildings/bld_tower_001_frame_001.png`
- Create: `art_source/rejected/2026-08-10-runtime-contaminated/README.md`

1. 在 pytest 中构造“主建筑 + 邻格碎片 + 小噪点”的 RGBA 图，断言隔离命令保留主连通主体、清掉邻格碎片、保留画布尺寸和透明边距。
2. 运行 `py -3 -m pytest tests/tools/test_process_art.py -q`，确认新测试因缺少实现失败。
3. 在 `process_art.py` 增加可复用的 `isolate_dominant_alpha_subject` 与 `isolate-alpha` CLI；不缩放、不移动，只清除不属于主主体的 alpha 岛。
4. 运行相关 pytest，确认通过。
5. 备份 7 个受污染帧，复制到临时目录，执行隔离，检查连通组件、边缘透明与尺寸，再原位写回。
6. 使用图像查看器检查 core/barracks/tower 三组接触表；运行 `npm run test:art-tools`、`npm run validate:art-runtime`。

### Task 2: 重排军团编队，恢复个体轮廓

**Files:**
- Modify: `tests/domain/Squad.test.ts`
- Modify: `assets/scripts/army/SquadFormation.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`

1. 增加行为测试：20 人编队的最小水平/纵向间距达到运行时精灵可读阈值；2/6/12/20 人均居中、层层后排展开；非法参数拒绝。
2. 运行 `npx vitest run tests/domain/Squad.test.ts`，确认密度测试失败。
3. 增加 `createReadableFormationAnchors`（或等价纯布局 API），以 32px 横向、26px 纵向为最低视觉间距，并保留 20 Sprite 上限。
4. `BattleView.buildSquadPresentation` 直接消费可读布局，不再二次乘以 `0.6/0.58` 压缩。
5. 运行相关 Vitest、Cocos typecheck，并生成 4P Assault 截图验证军团不再是色块团。

### Task 3: 强化弱小开局与三级城池跃迁

**Files:**
- Create: `tests/domain/CorePresentationPlanner.test.ts`
- Create: `assets/scripts/domain/CorePresentationPlanner.ts`
- Modify: `assets/scripts/presentation/StaticWorldPresenter.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`

1. 先写测试，断言 tier 1/2/3 依次增加轮廓尺度、占地、旗帜/光核强调，且 tier 1 的视觉权重不超过 tier 3 的 70%。
2. 运行测试确认缺少规划器而失败。
3. 实现纯 `planCorePresentation`，输出 sprite scale、shadow scale、glow strength、banner count、damage emphasis。
4. 在静态世界/战斗表现接线：tier 1 缩小并减少成熟装饰，tier 2 建立围墙，tier 3 扩大塔楼与发光核心；不改规则数值。
5. 截取 FTUE、首次建成和后期成长三张同机位对照图。

### Task 4: 建立敌人到核心的战斗归因视觉语法

**Files:**
- Create: `tests/domain/CombatCuePlanner.test.ts`
- Create: `assets/scripts/domain/CombatCuePlanner.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/simulation/LocalMatchSimulation.ts` only if a stable target/source identifier is absent

1. 写表驱动测试，断言 melee/ranged/siege/boss 分别生成短斩弧、抛射弧、地面冲击线、双阶段首领预警；颜色和宽度在灰阶下仍可由形状区分。
2. 测试确认规划器缺失而失败。
3. 实现纯 cue 规划器，输入攻击者类型、源/目标、命中进度、低画质/减少动态选项，输出 anticipation、trajectory、impact 三段。
4. `BattleView` 使用对象池/单一 Graphics 批绘，不为每次攻击永久创建节点；核心受压时同时画来源扇区和命中涟漪。
5. 运行测试与压力测试，截图验证“谁在打谁、从哪来、是否命中核心”无需文字即可判断。

### Task 5: 把成长卡从符号图改为未来形态预演

**Files:**
- Modify: `tests/domain/GrowthPreviewPlanner.test.ts`
- Modify: `assets/scripts/domain/GrowthPreviewPlanner.ts`
- Modify: `assets/scripts/ui/BattleHud.ts`

1. 写测试，断言每条成长路线给出 before/after 场景构成：主体尺度、军团人数、城池层级、资源节点/货车、领地边界中的至少一种可见结构变化，同时保留克制目标和机会成本。
2. 运行测试确认新场景字段缺失。
3. 扩展 `GrowthPreviewPlan`，只输出数据，不引用 Cocos 类型。
4. 重绘卡片：减少文案，扩大 before→after 小战场；使用旗帜、城墙、车辆、队形、武器轮廓与威胁目标，而不是点线占位符。
5. 验证三条候选卡在 1280×720 和微信安全区内清晰，截取每条路线样例。

### Task 6: 重做胜负结算为“最后一城”仪式

**Files:**
- Create: `tests/domain/ResultPresentationPlanner.test.ts`
- Create: `assets/scripts/domain/ResultPresentationPlanner.ts`
- Modify: `assets/scripts/ui/ResultPanel.ts`
- Modify: `assets/scripts/domain/ResultInsightPlanner.ts` only for concise player-facing copy

1. 写测试，断言胜利输出完整城核、金色旗帜、军团剪影和 3 段成长回顾；失败输出破碎核心、主要失败原因图标和明确的下一局建议；平局有中性收束。
2. 运行测试确认规划器不存在。
3. 实现纯结果表现规划器，从 winner、成长、军团规模和 telemetry 生成有限枚举的视觉剧本。
4. `ResultPanel` 以大图形主叙事、短文本为辅：顶部结局徽记，中部最终城池/破碎核心，底部三段成长轨迹和重开按钮。
5. 生成胜利与失败截图，检查色盲/灰阶可区分。

### Task 7: 山海区域材质与资源生态层级

**Files:**
- Create: `tests/domain/RegionArtPlanner.test.ts`
- Create: `assets/scripts/domain/RegionArtPlanner.ts`
- Modify: `assets/scripts/presentation/BattleView.ts`
- Modify: `assets/scripts/presentation/StaticWorldPresenter.ts`

1. 写测试覆盖安全腹地、资源带、中央争夺区、妖潮入口四个视觉区域的地表值域、边界形状和地标密度。
2. 实现不增加碰撞复杂度的区域规划器，复用现有 ground/road/edge/decal/veg/rock 素材，建立青绿安全区、土金资源带、紫暗入口和中央界心。
3. 资源节点按剩余量出现“饱满→稀疏→枯竭”轮廓反馈；文字仅作辅助。
4. 运行纯逻辑与运行时预算测试，截取探索、争夺、妖潮三阶段图。

### Task 8: 全量验证、台账和发布差距复评

**Files:**
- Modify: `docs/reviews/011-game-art-and-gameplay-connoisseur-critique.md`
- Modify: `docs/progress.md`
- Modify: `docs/memory/2026-08-10.md`
- Create: `.artifacts/qa/2026-08-10-art-optimization-*.png`

1. 运行：`npm test`、`npm run test:art-tools`、`npm run validate:art`、`npm run validate:art-runtime`、`npm run typecheck:domain`、`npm run typecheck:cocos`、`npm run test:stress`。
2. 构建 Web、WeChat 2P、WeChat 4P；运行包体预算校验。
3. 用固定 QA 模式依次截 FTUE、采集、投放、首次建成、成长选择、4P 妖潮、胜利、失败；检查 1 秒识别、遮挡、灰阶与低画质降级。
4. 在 011 文档逐项标记完成证据，重评艺术发布准备度；更新 `docs/progress.md` 与每日记忆。
5. 只提交本轮明确修改的文本/代码/目标贴图，不吞入其他预存脏改动。
