# 004 — 角色与军团动画验收

验收日期：2026-08-10

## 结论

4 名英雄与 4 类军团已经完成本地 Bot MVP 所需的运行时动作闭环。角色移动不再是静态贴图平移；方案采用“正式关键帧 + 程序化动作曲线”，在控制微信包体和 Sprite 批次的同时，提供预备、触地、命中、受击、复活和撤退节奏。

## 身份与成长约束

- 蓝方：蓝金主色，角冠、长刃与白色披肩为身份锚点。
- 红方：红橙主色，火焰形头饰与宽刃为身份锚点。
- 琥珀方：黑金主色，岩甲、厚重肩线与巨刃为身份锚点。
- 紫方：紫银主色，月牙、银发与洁净银边为身份锚点；不得与紫暗红、锯齿轮廓的妖潮混淆。
- 军团 1–4 阶分别通过单位类型、编队数量 2/6/12/20、旗帜与轮廓体量递进，不用单纯换色冒充成长。

## 动作契约与来源

| 对象 | Manifest 动作契约 | 方向与最低帧数 | 程序化补强 |
| --- | --- | --- | --- |
| 全部 15 个 Actor | idle | down/right/up 各至少 1 帧 | 呼吸、微幅重心变化 |
| 全部 15 个 Actor | move | down/right/up 各至少 2 帧 | 触地弹跳、压缩伸展、轻微摆动 |
| 全部 15 个 Actor | attack | down/right/up 各至少 2 帧 | 预备、接触、过冲、回收 |
| 4 名英雄 | hurt/defeat/respawn/skill/retreatCharge/retreat | down/right/up 各至少 1 帧 | 击退、倒伏、回弹、蓄力与冲刺 |
| 4 类军团 | hurt | down/right/up 各至少 1 帧 | 受击偏移与压缩 |
| 7 类妖怪 | hurt/dissolve/retreat | down/right/up 各至少 1 帧 | 溶解、消散、撤离步态 |
| Boss | quake | down/right/up 各至少 2 帧 | 下压蓄势与重击形变 |

左向动作由右向关键帧镜像，保留武器和阵营识别；上下方向在 Manifest 中有显式契约。每条动画现在标记 `authored`、`directionAlias` 或 `procedural`，没有为复用帧或程序动作虚构“独立逐帧原画”。运行时因此诚实标记为 `hybrid`，而不是 `full`。

## 验证证据

- `ArtManifest.test.ts` 锁定全部 15 个 Actor、动作、方向与最低帧数。
- `AnimationFrameResolver.test.ts` 锁定同动作优先、右向镜像与降级规则。
- `ActorMotion.test.ts` 锁定攻击预备/接触、移动步态与减弱动态模式。
- 四方完整局浏览器验收：`artMode=hybrid`、`animationFallbacks=[]`、`animationHybrids` 来源列表非空、英雄池 4、怪物池峰值 31、军团池峰值 38、零运行时错误。
- 验收截图：`.artifacts/qa/2026-08-10-assault-4p.png`、`.artifacts/qa/2026-08-10-finished-4p.png`。

## 商业精修项

若继续冲刺广告级近景表现，可为技能、击倒、Boss 地震增加独立中间帧、武器拖尾和局部遮罩。它们属于表现上限，不是当前本地 Bot MVP 的动作缺口。
