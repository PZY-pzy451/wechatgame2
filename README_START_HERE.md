# 《山海守界》Codex 实现包

这是一个面向 **Cocos Creator 3.x + TypeScript + 微信小游戏** 的 PvPvE 2D 多人“领地吃鸡”实现规格包。

## 一句话产品定义

2–8 名玩家以弱小英雄 + 破败据点开局，在越来越强的山海妖潮倒计时压力下自动采集、自动投放、自动建设、自动战斗，通过 10 条可视化成长路线把“一个人”养成“一方势力”；玩家之间只能击退、抢资源、拖延发育，只有摧毁对方领地核心才能真正淘汰，最终只剩一座核心获胜。

## 必须保留的八个核心

1. 弱小开局
2. 明确威胁
3. 可视化建设
4. 自动战斗
5. 波次压力
6. 巨大成长跨度
7. 极低操作门槛
8. 中后期深养成

## 绝对不可改动的交互原则

- **采集自动化**：角色进入资源点交互半径后自动采集。
- **投放自动化**：角色携带资源进入基地/建筑投放区后自动转移资源。
- **建造自动化**：投放达到需求后自动开工并自动完成，不要求玩家点击“建造”。
- **战斗自动化**：普通攻击、士兵攻击、防御塔攻击均自动进行。
- **玩家只负责移动 + 关键决策**：优先保留一个摇杆和至多一个主动技能/撤退键。
- **人物被打倒不淘汰**：人物失败只会掉落一部分随身资源并返回基地。
- **领地核心被摧毁才淘汰**。
- **多人对局禁止变速**：正式 PvP 不提供 x1.5 / x2 游戏速度按钮。

## Codex 使用方式

将本目录解压到工作区后，让 Codex 先读取：

1. `AGENTS.md`
2. `docs/superpowers/specs/2026-08-09-shanhai-shoujie-design.md`
3. `docs/10_mvp_scope.md`
4. `docs/superpowers/plans/2026-08-09-shanhai-shoujie-mvp.md`
5. `prompts/CODEX_MASTER_PROMPT.md`

推荐给 Codex 的第一句话：

> Read `AGENTS.md`, the design spec, and the implementation plan first. Do not reinterpret the core rules. Implement only Phase 0–MVP in task order, use tests for pure game logic, and stop at each milestone for review.

## 参考美术

`assets/reference/growth_routes_style_reference.png`

该图片作为**视觉语言参考**，重点学习：大色块、粗轮廓、高可读性、Q版单位、阶段对比、蓝金玩家色、红紫威胁色、深海军蓝 UI 底色；不要逐像素复制任何第三方资产。
