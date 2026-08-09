# 08 Cocos 2D 技术架构

## 目标目录

```text
assets/
  scenes/
    Boot.scene
    Lobby.scene
    Battle.scene
    Result.scene
  scripts/
    app/
      GameBootstrap.ts
      SceneRouter.ts
    battle/
      MatchDirector.ts
      MatchPhase.ts
      MatchClock.ts
      WaveDirector.ts
      SpawnDirector.ts
    player/
      PlayerController.ts
      PlayerState.ts
      RespawnSystem.ts
    interaction/
      AutoInteractSensor.ts
      ResourceNode.ts
      DepositZone.ts
      BuildSite.ts
    combat/
      AutoCombat.ts
      TargetSelector.ts
      DamageSystem.ts
    base/
      BaseCore.ts
      Territory.ts
      Building.ts
      BuildingProgress.ts
    growth/
      GrowthSystem.ts
      GrowthRoute.ts
      UpgradeChoice.ts
    army/
      Squad.ts
      SquadFormation.ts
    ai/
      BotBrain.ts
      MonsterBrain.ts
    domain/
      MatchRules.ts
      ResourceRules.ts
      BuildRules.ts
      GrowthRules.ts
      CombatRules.ts
    config/
      ConfigLoader.ts
  prefabs/
  art/
server/                     # 联网阶段再创建
  src/
tests/
  domain/
```

## 关键原则

- `domain/` 不依赖 Cocos API，便于 Vitest 测试。
- Cocos Component 只负责绑定节点、输入、动画和把领域结果表现出来。
- 单一 `MatchDirector` 管理阶段，不允许每个系统自己维护一套倒计时。
- 配置驱动所有波次、建筑、成长数值。

## Phase 1：本地 Bot Vertical Slice

先在一台客户端模拟 2–4 玩家：
- 本地玩家 1 名。
- Bot 1–3 名。
- 所有核心规则完整。
- 先证明“自动发育 + 抢资源 + 波次 + 核心淘汰”好玩。

## Phase 2：服务端权威多人

推荐使用 Node.js WebSocket 权威房间服务，接口层保持可替换。

服务端权威：
- match phase / timer
- resource amount
- carried inventory
- damage / HP
- building progress
- core HP / elimination
- growth choices

客户端权威只允许：
- 本地输入意图
- 摄像机/UI
- 动画/特效预测

同步建议：
- 服务器逻辑 10–15 Hz。
- 客户端 30/60 FPS 插值表现。
- 大军团用聚合状态同步，而不是逐士兵高频同步。
