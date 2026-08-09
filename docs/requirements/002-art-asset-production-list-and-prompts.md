# 002 《山海守界》完整美术素材需求与生成提示词

版本：2026-08-09

适用工程：Cocos Creator 3.8.8，1280×720 横屏，微信小游戏优先

适用范围：当前冻结的 2–4 人本地 Bot PvPvE MVP

参考图：C:\Users\Admin\AppData\Local\Temp\codex-clipboard-945049ea-b7f9-4011-9b7f-cd2d2f47c88b.png

## 1. 文档目的

本文件是后续美术生成、修图、切图、图集、Cocos 导入和逐项替换的唯一母清单。后续每个运行时素材必须能追溯到本文件中的资产 ID；未登记的素材不进入批量生成。

参考图只用于提炼以下形式语言：Q 版比例、粗轮廓、大色块、三阶段成长对比、暖金色后期高光、卡片式信息层级。不得复制参考图中的具体人物、怪物、建筑、图标、文案或版式。参考图来源及商业改编权未核验，因此只保留在研究区，不进入发布包。

## 2. 冻结生产决定

- 角色、士兵、妖物采用四方向有限帧 SpriteSheet：down / left / right / up。
- 画面采用原创“山海边境守城”语汇，不直接挪用现实宗教圣物、受限纹样、具体文物或在世艺术家风格。
- 角色采用模块化分层：身体/服装底层 + 武器层 + 携带物层 + 阵营标识层 + 特效层，避免烘焙全部组合。
- 只制作当前 MVP 五路线：神兵、神躯、军团、灵运、界域。
- 当前不制作任务、科技、技能树、神兽/坐骑、商城、抽卡、联盟、赛季和剩余成长路线素材。
- 不制作自由摆放建筑菜单；建筑只对应固定工地、自动投放和自动建设。
- UI 图片不烘焙中文文字。标题、数字、说明和按钮文案由 Cocos Label 渲染。
- 阵营不能只靠换色区分；颜色之外必须有徽记、轮廓附件或旗形差异。
- 初、中、后期必须在 1 秒内通过体量、轮廓、层数、武器或单位数量读出差距。

## 3. 参考画风拆解

### 3.1 造型

- 人物 2.5–3 头身，头部和手部适度夸张，脚小但站姿稳定。
- 外轮廓使用深棕黑粗线；内部分割线更细，避免全身等粗造成脏乱。
- 角色和怪物以一个主形、一个副形和少量识别附件构成，小尺寸不依赖脸部细节。
- 建筑使用清楚的底座、中段、屋顶/旗帜三层结构；升级必须增加层数、体积或附属结构。
- 后期使用暖金轮廓光、少量星芒和更强体量，不用满屏粒子代替升级。

### 3.2 色彩、徽记和形状冗余

| 功能 | 主色 | 辅色 | 形状冗余 |
|---|---|---|---|
| 青霄守界者 | 靛蓝、湖蓝 | 暖金、米白 | 上扬云角徽记、燕尾旗 |
| 赤魇掠夺者 | 赤红、橙红 | 炭黑、铜金 | 断角火纹徽记、三角旗 |
| 玄甲镇山者 | 琥珀、土黄 | 玄黑、石灰 | 方山盾徽、方尾旗 |
| 紫宸逐月者 | 深紫、紫罗兰 | 银白、冷金 | 月牙环徽、长幡旗 |
| 妖潮 | 紫黑、暗红 | 毒粉、骨白 | 双角、有机裂纹、非人形轮廓 |
| 灵材 | 草绿、青绿 | 木棕、浅金 | 木石混合堆、叶片/矿脉轮廓 |
| 兽魂 | 紫晶、玫紫 | 金边、冷白 | 菱晶、魂火尾迹 |
| 中央界心 | 土金、古铜 | 金白、占领色 | 菱形核心、同心界环 |

材质只保留远景可读差异：木材用块状木纹，石材用少量裂面，金属用单条硬高光，灵能用实色核心加柔光。禁止照片纹理、噪点铺满和高频写实材质。

### 3.3 构图与视角

- 世界素材统一 3/4 俯视，地面接触点位于画布下中部。
- 角色四方向保持同一身高、脚点和武器长度，不能每个方向改变设计。
- 建筑正面朝镜头下方，左右体量平衡，顶部信息不遮挡 HUD。
- UI 图标先在 32 px 和 64 px 检查剪影，再检查颜色和纹理。
- 所有特效必须保留中心透明区或明确遮挡预算，不能盖住角色脚点和攻击前摇。

## 4. 运行时资产契约

### 4.1 文件与颜色

- 可编辑母版：分层 PSD、KRA 或同等原生文件；矢量图标同时保留 SVG 母版。
- 运行时导出：sRGB、RGBA PNG，透明背景；重新打开验证尺寸和 Alpha。
- 评审图：PNG/JPG，只用于审核，不作为母版或运行时文件。
- UI 与图标不得只保留扁平导出；文本、形状、描边和状态必须可编辑。
- 每个素材记录：资产 ID、来源、生成模型/版本、完整提示词、种子或参考图、修改人、母版版本、导出版本、权利状态。

### 4.2 尺寸、锚点与动画

| 类别 | 运行时单帧建议 | 锚点 | 方向 | 动作规格 |
|---|---:|---|---|---|
| 英雄 | 192×192 | 脚底中心 | 4 | 待机 4、移动 6、攻击 6、受击 3、击倒 6、复苏 6 |
| 军团士兵 | 96×96 | 脚底中心 | 4 | 待机 4、移动 6、攻击 5、受击 2、退场 4 |
| 小/远程妖物 | 128×128 | 脚底中心 | 4 | 待机 4、移动 6、攻击 6、受击 3、消散 5 |
| 精英/攻城妖物 | 256×256 | 脚底中心 | 4 | 待机 4、移动 6、攻击 8、受击 3、消散 6 |
| Boss | 512×512 | 脚底中心 | 4 | 待机 6、移动 8、普攻 8、震地 12、受击 4、消散 12 |
| 普通建筑 | 256×256 | 底座中心 | 1 | 静态等级图 + 独立循环件 |
| 核心/中央界心 | 384×384 | 底座中心 | 1 | 休眠、运转、受击、破坏/占领 |
| 图标 | 128×128 母版 | 中心 | 1 | 默认、选中、禁用由 UI 状态生成 |
| 普通 VFX | 128×128 或 256×256 | 中心/脚点 | 1 | 6–12 帧 |
| Boss VFX | 512×512 | 中心 | 1 | 12–20 帧，分预示、峰值、衰减 |

帧序固定为方向分行、时间从左到右。每格内容不得越界；相邻帧保持一致脚点。接触阴影为独立半透明素材，不烘焙进角色。

### 4.3 图集预算

- 英雄、军团、妖物、建筑、UI、VFX 分图集，不互相混装。
- 单张运行时图集以 2048×2048 为首选上限；Boss 可独立图集。
- 透明边保留挤出区，缩放和 mip 条件下不得出现黑白边。
- 同屏军团和妖物继续使用对象池；换贴图不得为每个士兵增加独立 AI。
- 低画质档可减少装饰帧和粒子，但不能删除危险预示、命中、建成和核心破坏反馈。

## 5. 提示词组装规则

后续生成使用：全局风格词 + 类别构图词 + 资产专属词 + 技术尾词 + 全局负向词。资产表中的“专属提示词”必须与公共块组合。

### 5.1 全局风格词 STYLE-S0

    original Chinese-myth-inspired chibi 2D game art, 2.5 to 3 heads tall, bold dark-brown outer outline, thinner inner lines, clean large color blocks, low texture noise, limited cel shading, highly readable silhouette, playful but battle-ready, warm gold highlight reserved for late-game power, cohesive mobile game asset family, three-quarter top-down view, polished hand-drawn sprite art, not copied from any existing character or artwork

### 5.2 技术尾词

角色/怪物 TECH-CHAR：

    same locked character design across every view, isolated on transparent background, full body visible, feet aligned to the same ground point, consistent scale and proportions, no cast shadow, no text, no frame border, production-ready sprite source

建筑/道具 TECH-OBJECT：

    isolated on transparent background, centered, complete silhouette, fixed three-quarter top-down camera, clean alpha edge, no text, no UI frame, no cropped parts, production-ready 2D game sprite source

UI TECH-UI：

    isolated icon or nine-slice-ready UI component, transparent background, clean vector-like edge, readable at 32 pixels, no baked text, no watermark

### 5.3 全局负向词 NEG-S0

    photorealistic, realistic anatomy, 3D render, glossy plastic, anime screenshot, pixel art, watercolor bleed, thin outline, excessive texture, noisy background, complex lighting, muddy colors, tiny details, text, letters, numbers, watermark, signature, logo, frame, cropped body, missing limbs, extra limbs, inconsistent costume, inconsistent perspective, floating feet, baked drop shadow, duplicate character, montage unless explicitly requested

### 5.4 动画动作附加词

| 动作 | 附加词 |
|---|---|
| 待机 | subtle breathing and cloth bounce, stable feet, seamless loop, restrained motion |
| 移动 | clear weight shift, readable contact and passing poses, seamless run loop, no sliding feet |
| 攻击 | anticipation, committed strike, readable impact pose, recovery, weapon arc kept inside cell |
| 受击 | short directional recoil, clear damage reaction, no pose ambiguity, quick recovery |
| 击倒/消散 | clear defeat silhouette, body remains non-gory, readable final pose or purple ash dissolution |
| 复苏 | gold-blue boundary light gathers from feet upward, hero returns to stable ready pose |

动画必须先通过角色四视图和关键姿势，再用批准图作为唯一角色参考生成动作帧。禁止每个动作重新发明服装、武器或头饰。

## 6. 总资产包概览

| 包 | 生产内容 | 预计生产单元 |
|---|---|---:|
| A 视觉开发 | 比例、色板、剪影、材质、升级、战场合成 | 8 张标准图 |
| B 世界环境 | 地表、道路、边缘、基地、界心、资源区、装饰 | 68 个静态/状态/套件输出 |
| C 英雄与成长 | 4 英雄、3 体型、4 武器、携带物、阵营附件、动画 | 72 张身体动作表 + 12 张武器覆盖动作表 + 29 个附件/状态输出 |
| D 军团 | 4 个视觉兵种、4 阵营标识层、5 类动作 | 20 张动作表 + 4 套阵营覆盖 |
| E 建筑 | 核心、箭塔、军营、界碑的 3 阶段与施工/破坏状态 | 28 个静态/状态输出 |
| F 资源运输 | 灵材、兽魂、掉落、资源飞行、两阶运输工具 | 28 个静态/状态输出 + 2 个运输动画组 |
| G 妖潮 | 3 小荒兽、远程、精英、攻城、Boss 与投射物 | 7 个动画组 + 8 个附件/VFX |
| H 系统 VFX | 自动交互、战斗、妖潮、成长、归墟、胜负 | 26 个特效单元 |
| I UI/UX | HUD、三选一、交互、地图、结算、设置和图标 | 至少 92 个组件状态/图标输出 |
| J 音频触觉 | BGM、环境、战斗、交互、系统提示和震动 | 7 条音乐 + 3 层环境声 + 48 条 SFX + 8 个触觉事件 |
| K 发布图 | Logo、图标、加载、分享、主视觉和截图母版 | 8 个母版单元 |

“生产单元”可能导出多个方向、动作或状态文件，不等于最终 PNG 数量。

## 7. A 包：视觉开发标准图

| ID | 素材 | 输出 | 专属提示词 |
|---|---|---|---|
| AD-001 | 全阵营英雄比例表 | 4 英雄同尺四视图 | four original frontier guardian heroes standing on one scale line, blue-gold cloud warden, red-orange horned raider, amber-black mountain sentinel, violet-silver moon ranger, identical chibi proportions, clearly different silhouettes |
| AD-002 | 世界尺度表 | 英雄、士兵、塔、核心、Boss | gameplay scale lineup from tiny squad soldier to hero, tower, core shrine, siege beast and colossal final boss, readable relative footprint |
| AD-003 | 阵营色板与徽记 | 4 色板、徽记、旗形 | four original faction identity kits using cloud-wing, broken-horn flame, square mountain shield and crescent ring motifs, no real religious or national symbols |
| AD-004 | 三阶段成长表 | 初/中/后英雄、城池、军团 | early middle late progression lineup, dramatic silhouette and size growth, simple cloth and wood to armored formation and luminous fortified shrine, no text |
| AD-005 | 材质语言表 | 木、石、铜、布、灵能、妖骨 | stylized mobile game material swatches and samples, chunky wood grain, faceted stone, matte bronze, woven cloth, glowing spirit crystal, dark beast horn |
| AD-006 | 妖潮剪影表 | 8 类剪影 | black silhouette lineup of three small beasts, ranged spirit beast, armored elite, siege beast and enormous horned boss, each readable without color |
| AD-007 | UI 组件样板 | HUD、卡片、按钮、图标 | cohesive dark-navy and warm-gold mobile game UI kit, rounded heavy outlines, parchment cream cards, red threat state, purple spirit accent, no text |
| AD-008 | 1280×720 战场目标图 | 双人、四方各 1 | complete top-down battlefield mockup, four corner bases, crossing dirt roads, central golden boundary core, chibi armies and purple monster wave, clean HUD safe zones, no text |

AD-001 至 AD-008 全部批准后才能批量生产动画。

## 8. B 包：世界与地图

| ID | 素材/数量 | 运行时要求 | 专属提示词 |
|---|---|---|---|
| ENV-GROUND-001 | 主草地底图 1 | 1280×720，大块明度 | clean stylized grassland battlefield ground, broad muted green color fields, sparse edge variation, no objects, no paths, top-down |
| ENV-ROAD-001 | 土路套件 12 | 直、弯、T、十字、端点 | modular warm ochre dirt road tiles, thick rounded edges, minimal stones, seamless connections, top-down game tileset |
| ENV-EDGE-001 | 战场边缘套件 8 | 草坡、石缘、暗界裂隙 | modular battlefield boundary pieces, dark green embankment, chunky stones and subtle purple void cracks, readable map limit |
| ENV-DECAL-001 | 地表贴花 8 | 草簇、土斑、碎石 | small low-contrast ground decals, grass clumps, soft soil patches and flat stones, transparent background |
| ENV-ROCK-001 | 岩石 6 | 大中小可组合 | six stylized faceted field rocks, warm gray and moss green, thick outline, top-down three-quarter view |
| ENV-VEG-001 | 植被 8 | 灌木、矮树、枯木 | eight chunky low-detail frontier plants, rounded bushes, small wind-shaped trees and two dead trunks, clean silhouettes |
| ENV-BOUNDARY-GATE-001 | 妖潮边界门 4 | 北东南西，紫黑 | organic purple-black boundary rift gate, horn-like silhouette, ominous inner glow, directional invasion landmark |
| ENV-BASEPAD-001 | 4 阵营基地地垫 | 同形不同徽记 | circular fortified base ground pad with faction crest, clear deposit ring, four identity variants, no building |
| ENV-TERRITORY-001 | 领地边界 3 阶 | 透明环，可程序着色 | three tiers of circular magical boundary line, rope-light ring to stone marker ring to luminous fortified sigil ring, neutral white-gold source |
| ENV-CENTER-001 | 中央界心 4 状态 | 休眠、激活、占领、失效 | ancient original boundary core platform, bronze earth ring and faceted gold diamond, dormant active claimed and collapsing states |
| ENV-CENTER-OVERLAY-001 | 占领覆盖 4 | 阵营徽记与色焰 | four faction claim overlays for the same core, crest-shaped energy and controlled color flame |
| ENV-RESPAWN-001 | 复苏阵台 1 | 基地内固定脚点 | small circular revival platform, carved abstract mountain-and-cloud geometry, blue-gold inner light |
| ENV-SHADOW-001 | 接触阴影 5 | 小、中、大、建筑、Boss | soft flattened oval contact shadows in five sizes, neutral black alpha, transparent background |

地图不加入可点击采集物、自由建造格或未实现的支线地标。

## 9. C 包：英雄、装备与体型成长

### 9.1 四名英雄

| ID | 英雄 | 固定识别特征 | 专属提示词 |
|---|---|---|---|
| HERO-BLUE | 青霄守界者 | 蓝短甲、金边、云冠、长柄神兵 | young steadfast cloud-boundary guardian, indigo short armor, warm gold trim, upward cloud-wing headpiece, compact long-handled weapon |
| HERO-RED | 赤魇掠夺者 | 赤黑皮甲、断角冠、橙铜刃 | aggressive frontier raider, red and charcoal leather armor, broken-horn headpiece, orange bronze hooked blade, forward-leaning silhouette |
| HERO-AMBER | 玄甲镇山者 | 琥珀玄甲、方肩、山盾徽 | sturdy mountain sentinel, amber and black lamellar armor, broad square shoulders, mountain shield crest, compact heavy polearm |
| HERO-VIOLET | 紫宸逐月者 | 紫银轻甲、月牙环、长飘带 | swift moon-boundary ranger, violet and silver light armor, crescent ring ornament, long controlled ribbon, curved spear blade |

每名英雄制作 T1 普通、T2 壮化、T3 神将三套身体动画组。代码 Lv.1–5 在这三套阶段之间切换。

体型词：

- T1：small but capable beginner, simple cloth and light armor, compact shoulders, no glow。
- T2：noticeably stronger body, wider shoulders, reinforced armor plates, one restrained faction-colored aura accent。
- T3：large divine-general silhouette, powerful torso and hands, layered armor, commanding but still chibi, warm gold rim light, no giant wings。

### 9.2 身体动画资产

| ID 规则 | 数量 | 内容 |
|---|---:|---|
| hero_[team]_body_t[1-3]_idle | 12 张表 | 4 方向 × 4 帧 |
| hero_[team]_body_t[1-3]_move | 12 张表 | 4 方向 × 6 帧 |
| hero_[team]_body_t[1-3]_attack | 12 张表 | 4 方向 × 6 帧，统一武器连接点 |
| hero_[team]_body_t[1-3]_hit | 12 张表 | 4 方向 × 3 帧 |
| hero_[team]_body_t[1-3]_defeat | 12 张表 | 4 方向 × 6 帧，无血腥 |
| hero_[team]_body_t[1-3]_respawn | 12 张表 | 4 方向 × 6 帧 |

组装公式：STYLE-S0 + 英雄专属词 + 体型词 + 动作词 + TECH-CHAR + NEG-S0。

### 9.3 神兵、携带物、光环

| ID | 素材 | 输出/状态 | 专属提示词 |
|---|---|---|---|
| GEAR-WEAPON-001 | T1 木铁短兵 | 待机/移动/攻击覆盖层 | compact frontier polearm made from dark wood and simple iron, humble early-game silhouette |
| GEAR-WEAPON-002 | T2 精制蓝钢兵 | 同上 | refined blue-steel polearm, wider blade, one clean gold fitting, clear mid-game silhouette |
| GEAR-WEAPON-003 | T3 赤金重兵 | 同上 | large red-gold spirit weapon, angular blade, stronger reach silhouette, restrained inner glow |
| GEAR-WEAPON-004 | T4 山海神兵 | 同上 | colossal readable boundary divine weapon, dark metal core, gold-white edge, original abstract beast geometry |
| GEAR-BAG-001 | 随身包 3 状态 | 空、半满、满，四方向 | small rugged resource satchel in empty half-full and full states, visible spirit crystal and wood pieces |
| GEAR-AURA-001 | 神躯中期光环 | 8 帧循环 | restrained faction-colored body aura, slow breathing ring, does not obscure feet |
| GEAR-AURA-002 | 神躯后期光环 | 10 帧循环 | warm gold and faction-color divine-general aura, upward energy motes, clean gap around face and weapon |
| GEAR-TRAIL-001 | 武器拖尾 | T2/T3/T4 三强度 | three levels of clean curved weapon slash trail, blue-white, red-gold and gold-purple |
| FACTION-CREST-001 | 四阵营徽记 | SVG + 128 PNG | 使用 AD-003 通过稿，不含文字 |
| FACTION-FLAG-001 | 四阵营旗 | 小旗、长幡各一 | four faction banners with distinct outer shapes and original crests, bold outline, no letters |

## 10. D 包：军团

军团仍使用聚合逻辑；以下兵种只负责视觉差异，不新增独立 AI、技能或碰撞。

| ID | 视觉角色 | 出现阶段 | 专属提示词 |
|---|---|---|---|
| SQUAD-001 | 短矛乡勇 | 2 人起步 | small chibi frontier militia, short spear, cloth cap, simple tunic, eager readable stance |
| SQUAD-002 | 弓弩手 | 6 人阶段 | small chibi ranged squad member, compact crossbow, light shoulder guard, clear ranged silhouette |
| SQUAD-003 | 盾卫 | 12 人阶段 | small chibi shield guard, broad rectangular shield, short weapon, dense defensive silhouette |
| SQUAD-004 | 扛旗精锐 | 20 人阶段 | small elite standard bearer, tall faction banner, reinforced helmet, anchors a large formation |

每个视觉角色制作待机、移动、攻击、受击、退场五套四方向动画。身体使用中性可着色区域，阵营徽记、旗帜和重点色通过四套覆盖层提供。在 48 px 显示高度下仍需区分矛、弩、盾、旗。

## 11. E 包：建筑与建设状态

### 11.1 建筑等级

| ID | 建筑 | 三阶段轮廓 | 专属提示词 |
|---|---|---|---|
| BLD-CORE-001 | 核心神祠 | 木石小祠 → 双层界殿 → 发光神城核心 | original boundary core shrine progression, small wood-and-stone sanctuary, reinforced two-level boundary hall, monumental layered divine city core with flags and glowing diamond, no real religious icon |
| BLD-TOWER-001 | 箭塔 | 木架 → 石木塔 → 金边多层塔 | three-tier automatic defense tower, wooden watch platform, stone-and-wood arrow tower, tall gold-trim boundary turret |
| BLD-BARRACKS-001 | 军营 | 帐篷 → 石木营房 → 旗阵统军府 | three-tier barracks progression, compact training tent, fortified stone-wood hall, large command barracks with banners and muster yard |
| BLD-MARKER-001 | 界碑 | 木桩 → 石碑 → 发光界门碑 | three-tier territory marker, carved wood stake, heavy faceted stone stele, luminous boundary gate stele with floating ring, abstract symbols only |

每种建筑导出 3 个等级 × 1 中性底色，并保留可程序着色的布旗/发光遮罩。核心额外提供四阵营徽记覆盖。

### 11.2 工地与破坏状态

| ID | 素材 | 状态/数量 | 专属提示词 |
|---|---|---|---|
| BLD-SITE-001 | 空工地 | 塔、军营、界碑 3 | fixed construction foundation marker, ropes, stakes and a simple building footprint symbol, no text |
| BLD-FUND-001 | 自动投放堆 | 25/50/75% | growing piles of timber, stone and purple spirit crystals on a foundation, three progress states |
| BLD-BUILD-001 | 施工骨架 | 25/50/75% | three construction stages, chunky scaffolding and rising stone structure, clear silhouette growth |
| BLD-UPGRADE-001 | 升级覆盖 | 8 帧循环 | gold boundary lines tracing upward around an existing building, restrained upgrade loop |
| BLD-DAMAGE-001 | 受损覆盖 | 轻/重 | stylized cracks, broken banner and small smoke puffs as transparent damage overlays |
| BLD-RUIN-001 | 废墟 | 塔、营、碑、核心 4 | compact readable ruins, broken silhouette, no gore, low obstruction |

## 12. F 包：资源、掉落与运输

| ID | 素材 | 状态/数量 | 专属提示词 |
|---|---|---|---|
| RES-MATERIAL-001 | 灵材资源点 | 3 外形 × 满/中/低/空 | harvestable spirit timber and green mineral cluster, logs, mossy stones and glowing green seams, four depletion states |
| RES-SOUL-001 | 兽魂资源点 | 2 外形 × 满/中/低/空 | rare purple beast-soul crystal cluster with ghost-flame tails and warm gold rim, four depletion states |
| RES-DROP-001 | 击倒掉落 | 灵材、兽魂、混合 3 | small dropped resource bundles, tied spirit timber, purple soul shards and a mixed pouch burst |
| RES-TOKEN-001 | 飞行资源 | 灵材、兽魂 2 | single green spirit-material token and purple beast-soul token with short curved motion tail |
| RES-CART-001 | 中期运输车 | 待机/移动四方向 | small chibi handcart for automatic resource hauling, wood frame, green crystal cargo, faction cloth tag |
| RES-CART-002 | 后期灵运车 | 待机/移动四方向 | advanced automatic spirit transport wagon, larger wheels, covered cargo, gold mechanism and purple lantern |
| RES-CART-CARGO-001 | 货物 | 空、半满、满 | modular cart cargo in empty half-full and overflowing states, timber stone and spirit crystals |

资源点通过走近自动采集，素材中禁止鼠标、手指、点击按钮或“领取”文字。

## 13. G 包：妖潮

| ID | 妖物 | 玩法职责 | 专属提示词 |
|---|---|---|---|
| MON-MELEE-001 | 角背獾兽 | 小型近战 A | small squat horn-backed badger beast, purple-black fur mass, red face mark, low charging silhouette |
| MON-MELEE-002 | 裂口蜥兽 | 小型近战 B | small broad-mouthed lizard beast, dark violet scales, two asymmetrical horns, quick low silhouette |
| MON-MELEE-003 | 刺尾犬兽 | 小型近战 C | small spiked-tail hound beast, purple charcoal body, angular red mane, pack hunter silhouette |
| MON-RANGED-001 | 魂囊投射兽 | 远程压力 | lean ranged spirit beast with inflated purple soul sac and raised horn nozzle, clearly fires a glowing orb |
| MON-SIEGE-001 | 负碑攻城兽 | 优先建筑 | massive quadruped siege beast carrying a cracked dark boundary slab, broad battering head, dark red armor plates |
| MON-ELITE-001 | 甲山精英兽 | 冲撞破阵 | large armored mountain beast, layered black stone plates, bright purple cracks, oversized front horns |
| MON-BOSS-001 | 归墟吞界兽 | 最终 Boss | colossal original boundary-devouring beast, serpentine mountain body with four limbs, jade-black scales, purple void mane, broken gold boundary rings caught on horns, enormous readable head and claws |
| MON-BOSS-SHADOW-001 | Boss 阴影 | 1 | large soft irregular oval shadow matching a colossal four-limbed serpentine beast |

每类制作待机、移动、攻击、受击、消散。Boss 额外制作震地和登场。小荒兽三个变体共用碰撞尺寸和动作时长。

| ID | 攻击附件 | 专属提示词 |
|---|---|---|
| MON-PROJ-001 | 远程魂弹 | small purple spirit orb projectile, dark core, magenta tail, six-frame loop |
| MON-SIEGE-HIT-001 | 攻城撞击 | heavy red-black impact burst with stone chips and broad horizontal force shape |
| MON-ELITE-CHARGE-001 | 精英冲锋前摇 | purple ground claw lines and dust wedge clearly telegraphing a forward charge |
| MON-BOSS-INTRO-001 | Boss 登场裂隙 | colossal boundary rift opening, purple void, red rim, gold fragments pulled inward |
| MON-BOSS-QUAKE-001 | 震地预警 | large circular ground hazard, broken concentric rings, purple cracks, clear safe outer edge |
| MON-BOSS-QUAKE-002 | 震地爆发 | upward dark stone and purple energy eruption, strong center impact, readable transparent edges |
| MON-DISSOLVE-001 | 妖物消散 | purple ash and soul fragments dissolving upward, five-frame non-gory effect |

## 14. H 包：战斗、交互与阶段 VFX

| ID | 对应事件 | 规格 | 专属提示词 |
|---|---|---|---|
| VFX-COLLECT-001 | 自动采集 | 8 帧循环 | green circular gathering ring, leaves and material sparks moving toward center |
| VFX-DEPOSIT-001 | 自动投放 | 10 帧 | curved green and purple resource trails flying from hero to core |
| VFX-BUILD-001 | 建造中 | 8 帧循环 | warm gold progress lines and small dust puffs around a construction site |
| VFX-BUILD-COMPLETE-001 | 建成 | 12 帧 | warm-gold outline reveal and two restrained star sparks |
| VFX-MELEE-001 | 英雄命中 | 6 帧 | compact bright-gold slash impact with dark center notch, directional |
| VFX-SQUAD-001 | 军团命中 | 5 帧 | small blue-white hit spark for many simultaneous attacks |
| VFX-TOWER-001 | 箭塔发射 | 6 帧 | gold-blue boundary bolt muzzle flash and compact projectile |
| VFX-HIT-HERO-001 | 英雄受击 | 4 帧 | short red-orange impact star with one recoil line, non-gory |
| VFX-HIT-BUILDING-001 | 建筑受击 | 6 帧 | stone chip and shield ripple impact, faction-color rim |
| VFX-DEFEAT-001 | 英雄击倒 | 10 帧 | resource pouch burst followed by dimmed crest and retreating light |
| VFX-RESPAWN-001 | 英雄复苏 | 12 帧 | boundary light gathers upward on revival platform |
| VFX-WARNING-001 | 妖潮预警 | 边框 8 帧 | red-black pulsing border with directional horn notches, no full-white flash |
| VFX-WAVE-SPAWN-001 | 妖潮生成 | 10 帧 | purple boundary smoke and clawed shadows entering from map edge |
| VFX-GROWTH-001 | 成长应用 | 五路线各 10 帧 | separate route reveals: weapon outline, body aura, formation banner, cart wheel trail, territory ring |
| VFX-CORE-SHIELD-001 | 核心保护 | 常驻 8 帧 | transparent faceted shield dome, faction rim, calm pulse |
| VFX-CORE-HIT-001 | 核心受击 | 6 帧 | diamond core crack flash, short red shock line and gold fragments |
| VFX-CORE-DESTROY-001 | 核心摧毁 | 16 帧 | boundary core fracture, diamond splits, faction light extinguishes, fragments pull inward |
| VFX-CENTER-CLAIM-001 | 占领界心 | 12 帧 | faction-colored vertical beam and one expanding gold ring |
| VFX-TERRITORY-EXPAND-001 | 界域成长 | 14 帧 | circular line expands, stone markers rise at four points, faction glow settles |
| VFX-FINAL-COLLAPSE-001 | 最终归墟 | 16 帧循环 | outer battlefield darkens and fractures inward, purple void edge, center readable |
| VFX-VICTORY-001 | 胜利 | 14 帧 | warm gold boundary seal, upward flag ribbons and restrained star sparks |
| VFX-DEFEAT-RESULT-001 | 失败 | 12 帧 | broken faction crest settles into dark embers, encouraging recovery tone |
| VFX-INTERACT-RING-001 | 自动互动圈 | 白/金/绿/紫 4 | clean circular proximity ring with one rotating notch |
| VFX-PROGRESS-RING-001 | 进度环 | 1 | 中性白金可遮罩圆环，不生成文字 |
| VFX-DAMAGE-NUMBER-001 | 伤害底花 | 普通/暴击/建筑 3 | 只生成小图形底花，数字由 Label 渲染 |
| VFX-OFFSCREEN-001 | 屏外危险 | 4 方向 | small horn-shaped directional danger pointer, purple-red, readable at 32 pixels |

军团小特效必须合并或抽样，不能让 20 名士兵同时播放最高强度反馈。

## 15. I 包：UI/UX

### 15.1 HUD 和操作

| ID | 组件 | 状态 | 专属提示词 |
|---|---|---|---|
| UI-PANEL-001 | 深海军蓝 HUD 九宫格 | 默认/强调 | dark navy rounded HUD panel, thick outline, subtle inner highlight, nine-slice-ready |
| UI-PANEL-002 | 米白成长卡 | 默认/选中/禁用 | warm parchment-cream card with chunky dark border and gold selected state, no text |
| UI-PANEL-003 | 红色威胁面板 | 默认/脉冲 | dark red threat panel with horned corner silhouette, no text |
| UI-BUTTON-001 | 主按钮 | 默认/按下/禁用 | blue-gold rounded action button, chunky outline, empty center for engine text |
| UI-JOYSTICK-001 | 虚拟摇杆 | 底盘/头/激活环 | translucent joystick kit, dark-green base, gold active ring |
| UI-BACKPACK-001 | 携带量条 | 空/填充/满 | compact capacity bar frame with pouch silhouette, no numbers |
| UI-COREBAR-001 | 核心生命框 | 我方/敌方/多敌 | core health frames, blue-gold ally, red enemy and segmented multi-enemy version |
| UI-WAVEBADGE-001 | 波次徽章 | 1–7 | seven threat badge silhouettes from small horn to broken boundary crown, no numbers |
| UI-MINIMAP-001 | 小地图框 | 1 | dark teal minimap frame, rounded corners, four cardinal notches |
| UI-SKILL-001 | 冲阵斩预留 | 可用/冷却/禁用 | active skill frame with sweeping polearm icon, cooldown-mask friendly |
| UI-RETURN-001 | 回城预留 | 默认/按下 | boundary gate return icon and compact button frame |

UI-SKILL-001 与 UI-RETURN-001 在对应逻辑实现前不得放入正式 HUD。

### 15.2 图标、成长和结算

| ID | 图标/组件包 | 数量 | 专属提示词 |
|---|---|---:|---|
| ICON-RESOURCE-001 | 灵材、兽魂、容量 | 3 | green spirit timber bundle, purple beast-soul crystal, rugged carry pouch |
| ICON-GROWTH-001 | 神兵、神躯、军团、灵运、界域 | 5 | divine polearm, powerful torso, formation flag, spirit cart, expanding boundary stele |
| ICON-BUILDING-001 | 核心、塔、军营、界碑 | 4 | core shrine, defense tower, barracks and territory marker with distinct silhouettes |
| ICON-PHASE-001 | 搜集、预警、守界、成长、归墟、结束 | 6 | resource trail, horn alarm, shielded gate, three-choice seal, collapsing ring, final crest |
| ICON-MAP-001 | 玩家、核心、资源、妖潮、Boss、界心 | 6 类 | 形状区别 + 四阵营覆盖，不只用色点 |
| ICON-STATUS-001 | 采集、投放、建造、保护、击倒、复苏 | 6 | compact status icons with clear action silhouettes |
| ICON-SETTINGS-001 | 音乐、音效、震动、低动态、低画质、退出 | 6 | accessible settings icons, consistent heavy outline |
| UI-GROWTH-PREVIEW-001 | 神兵初/中/后预览 | 3 | isolated early middle late divine-weapon progression, short wood-and-iron polearm to refined blue steel to colossal gold-edged boundary weapon, no text |
| UI-GROWTH-PREVIEW-002 | 神躯初/中/后预览 | 3 | isolated early middle late guardian-body progression, compact beginner to armored strong form to large divine-general silhouette, no text |
| UI-GROWTH-PREVIEW-003 | 军团初/中/后预览 | 3 | isolated early middle late army progression, two militia to mixed twelve-unit formation to twenty-unit elite banner formation, no text |
| UI-GROWTH-PREVIEW-004 | 灵运初/中/后预览 | 3 | isolated early middle late economy progression, hand gathering pile to small transport cart to advanced spirit wagon and abundant depot, no text |
| UI-GROWTH-PREVIEW-005 | 界域初/中/后预览 | 3 | isolated early middle late territory progression, small marked camp to stone boundary outpost to luminous fortified boundary city, no text |
| UI-GROWTH-ARROW-001 | 成长箭头 | 默认/完成 | chunky downward progression arrow, warm yellow, completed gold glow |
| UI-RESULT-VICTORY-001 | 胜利标题底图 | 1 | warm gold boundary seal, intact final city silhouette, empty title center |
| UI-RESULT-DEFEAT-001 | 失败标题底图 | 1 | broken boundary seal and distant surviving rival city, empty title center |
| UI-RECAP-001 | 成长回顾框 | 1 | dark navy recap panel with five route slots and one hero slot, no text |
| UI-LOADING-001 | 加载进度框 | 1 | boundary path loading bar, resources travel toward core, no numbers |
| UI-TOAST-001 | 短提示框 | 普通/危险/完成 | compact toast frames, neutral dark, red danger, gold completion |

字体不由图像模型生成。只使用具有明确商业许可和完整简体中文覆盖的字体，并保存许可、版本和来源记录。

## 16. J 包：音频与触觉

### 16.1 音乐

| ID | 音频 | 时长 | 生成提示词 |
|---|---|---|---|
| BGM-GATHER-001 | 搜集期 | 90–120s 循环 | light frontier preparation music, plucked strings, wooden percussion, subtle wind, curious forward motion, no vocal, loopable |
| BGM-WARNING-001 | 预警层 | 8s | short escalating boundary alarm, low drum pulse and strained strings, clean countdown ending |
| BGM-ASSAULT-001 | 守界战 | 90–120s 循环 | energetic chibi fantasy defense battle, strong drums, short brass-like stabs, plucked string rhythm, no vocal |
| BGM-GROWTH-001 | 天命选择 | 12–20s 循环 | brief suspended choice music, warm bells and soft strings, thoughtful but urgent |
| BGM-FINAL-001 | 归墟/Boss | 120s 循环 | colossal boundary collapse battle, deep drums, dark bowed texture, gold heroic motif, no borrowed ritual melody |
| BGM-VICTORY-001 | 胜利 | 8–12s | warm victorious boundary fanfare, gold bell accent, concise cadence |
| BGM-DEFEAT-001 | 失败 | 8–12s | brief somber but encouraging defeat cue, single returning hope motif |

环境底声分风草背景、基地活动中景、妖潮边界低频三层，必须可独立混音和静音。

### 16.2 SFX

| 组 | ID 范围 | 数量 | 内容 |
|---|---|---:|---|
| UI | SFX-UI-001–008 | 8 | 按钮、卡片出现/选择、禁用、提示、结算、重开；短、干、无赌场式亮片声 |
| 资源 | SFX-RES-001–006 | 6 | 灵材/兽魂采集、装包、满包、投放、掉落 |
| 建设 | SFX-BLD-001–006 | 6 | 投料、施工循环、塔/军营/界碑完成、升级 |
| 英雄 | SFX-HERO-001–006 | 6 | 挥击、命中、受击、击倒、复苏、资源爆落 |
| 军团/塔 | SFX-ARMY-001–004 | 4 | 群体轻击、盾击、弩击、箭塔 |
| 妖潮 | SFX-MON-001–008 | 8 | 三小兽、远程、精英、攻城、Boss 吼、震地 |
| 核心/界心 | SFX-CORE-001–006 | 6 | 护盾、受击、破坏、激活、占领、归墟 |
| 系统 | SFX-SYS-001–004 | 4 | 预警、波次生成、成长应用、胜负确认 |

高频资源和军团音使用并发上限、随机微变和冷却。Boss、核心破坏、成长完成同一时刻只能有一个前景主信号。关键声音必须有文字、形状或 VFX 替代。

### 16.3 触觉

记录轻采集、满包、成长确认、英雄受击、击倒、建筑完成、核心重击、Boss 震地 8 类接口事件。所有触觉可关闭；强度在目标微信设备上核验。

## 17. K 包：发布与传播母版

| ID | 素材 | 母版 | 专属提示词 |
|---|---|---|---|
| MKT-LOGO-001 | 《山海守界》字标 | 矢量横/方版 | 文字由授权字体和人工字形完成；模型只生成无字界门徽章 |
| MKT-ICON-001 | 应用图标 | 2048×2048 | single blue-gold boundary diamond core protected by a stylized mountain gate, dark navy background, no text |
| MKT-LOADING-001 | 加载主图 | 2560×1440 | blue-gold chibi guardian and small army defending a growing city from purple beast tide, central golden core, empty logo space |
| MKT-SHARE-001 | 分享主图 | 可裁切母版 | compact clash at central core, four faction colors, colossal purple boss, clean hierarchy, no UI |
| MKT-KEYART-001 | 商业主视觉 | 3840×2160 | four original guardians, early camp transforming into luminous late city, monster wave and boss, gold versus purple |
| MKT-GROWTH-001 | 五路线海报 | 2560×1440 | five-column progression showcase for weapon body army economy territory, early middle late, no copied layout |
| MKT-SCREEN-001 | 商店截图模板 | 5 张 | 搜集、妖潮、成长、Boss、胜负真实画面，不伪造玩法 |
| MKT-QRFRAME-001 | 二维码框 | 矢量 | simple blue-gold boundary gate frame with clear empty square center, no text, no fake code |

各发布渠道最终尺寸、裁切和文件限制必须在导出当日按当前官方要求核验；本文件只规定母版。

## 18. 文件结构与命名

实施阶段建议建立以下目录：

    art_source/
      references/rights-register/
      characters/heroes/
      characters/squads/
      monsters/
      buildings/
      environment/
      ui/
      vfx/
      audio/
      marketing/
    assets/art/runtime/
      atlases/
      characters/
      monsters/
      buildings/
      environment/
      ui/
      vfx/
      audio/

运行时命名：类别_对象_阵营或变体_等级_动作_方向_版本.ext。

- hero_blue_body_t2_move_down_v001.png
- weapon_t3_attack_left_v001.png
- monster_siege_attack_up_v001.png
- building_core_t3_base_v001.png
- ui_growth_card_selected_v001.png
- vfx_core_destroy_v001.png

禁止 final、final2、new、改好版等不可排序名称。运行时文件只从批准母版导出，不直接在 PNG 上返修。

## 19. 生产批次与依赖

1. P0 风格锁定：完成 AD-001–008，只批准比例、轮廓、视角、色板和材质。
2. P1 可读性纵切：青霄 T1/T3、赤魇 T1、两类小怪、Boss、核心 T1/T3、塔 T1、两类资源、基础 HUD。
3. P2 完整静态资产：四英雄三体型、建筑三阶、地图、资源、全部 UI 图标。
4. P3 动画与 VFX：先关键姿势，再补中间帧；进引擎验证脚点、遮挡和对象池。
5. P4 音频与多感官：单通道验证后组合，建立并发、优先级和静音替代。
6. P5 发布母版：只使用通过运行时验收的设计，不用宣传图反向定义未实现玩法。

每批必须以前一批批准资产作为引用图。若角色身份、比例或相机改变，停止后续动画并回到 P0。

## 20. Cocos 替换映射

代码侧名称必须原样保留在导入台账和替换任务中：界碑对应 `territoryMarker`；妖潮预警对应 `WAVE_WARNING`；核心摧毁对应 `CORE_DESTROYED`。美术资产仍使用下表中的稳定资产 ID，避免把显示名称直接当作代码键。

| 当前参数化绘制 | 目标素材 |
|---|---|
| BattleView.drawPlayer | HERO 身体层 + GEAR 武器/背包 + AURA/VFX |
| BattleView.renderSquads | SQUAD 动画 + 阵营覆盖层，继续复用军团对象池 |
| BattleView.renderMonsters | MON 动画 + 攻击附件，继续复用怪物对象池 |
| BattleView.drawCore | BLD-CORE 三阶 + 阵营覆盖 + 核心 VFX |
| BattleView.drawBuilding | 塔/军营/界碑 + 工地状态 |
| 资源菱形 | RES-MATERIAL/RES-SOUL 状态图 |
| 中央圆与菱形 | ENV-CENTER + 占领覆盖 + 归墟 VFX |
| 圆形领地线 | ENV-TERRITORY + 程序着色 |
| BattleHud.drawRouteIcon | ICON-GROWTH-001 |
| Graphics 面板/按钮 | 九宫格 UI；文本继续使用 Label |
| 屏幕红色填充 | VFX-WARNING，保留低动态替代 |

替换逐类进行；每类保留开关可回退参数化灰盒，用于比较视觉、帧率、内存和包体。

## 21. 验收清单

### 21.1 视觉

- [ ] 角色、四阵营、四建筑、五类妖物在黑色剪影下可区分。
- [ ] 初、中、后阶段缩小到实机尺寸后仍能在 1 秒内排序。
- [ ] 灰度下核心、危险、资源和成长选择仍有形状/位置冗余。
- [ ] 同一角色四方向服装、武器、身高、脚点和光向一致。
- [ ] 黑、白、草地、土路背景上没有透明黑边、白边或裁切。
- [ ] UI 不烘焙文字；最长中文文案不会挤压关键图标。
- [ ] 特效不遮挡危险前摇、英雄脚点、核心血量或成长选择。

### 21.2 动画与多感官

- [ ] 攻击具有前摇、承诺、命中、恢复，不能只在命中帧闪光。
- [ ] 建造、成长、Boss、核心破坏分别只有一个主导反馈通道。
- [ ] 关闭音乐、音效、震动或高动态后，核心任务仍可完成。
- [ ] 军团 20 人同屏时小命中效果和音效按规则合并。
- [ ] Boss 震地预警与伤害区域同中心、同方向、同时间语义。

### 21.3 技术与权利

- [ ] 每个资产有唯一 ID、母版、运行时导出和来源记录。
- [ ] 参考图、字体、第三方纹样、音频和生成模型使用条件已登记。
- [ ] 来源未知或商业改编权不明确的素材未进入运行时或宣传包。
- [ ] Web、微信双人和微信四方构建均能加载素材且无丢图。
- [ ] 目标微信低档设备完成 15 分钟 FPS、内存、前后台恢复和触控测试。
- [ ] 替换后节点与监听数量无持续增长，对象池峰值仍受控。

## 22. 完成定义

1. A–K 包所有必做 ID 均有批准母版、运行时导出和权利记录。
2. 核心流程从开局、采集、投放、建设、妖潮、成长、归墟到结算全程不再出现几何占位素材。
3. 五条成长路线均有机制与可见轮廓变化，未引入剩余五条路线。
4. 双人和四方完整局通过浏览器与微信真机视觉、性能和多感官验收。
5. 目标玩家能在无引导测试中识别倒计时、自动交互、敌我、成长差异和核心淘汰规则。
