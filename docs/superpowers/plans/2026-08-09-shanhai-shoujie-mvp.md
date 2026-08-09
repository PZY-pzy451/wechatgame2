# Shanhai Shoujie MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a playable 2–4 player local-bot vertical slice in Cocos Creator 3.x that validates auto collection/deposit/building, wave pressure, giant visible growth, PvP knockback/respawn, core elimination, and a final boss.

**Architecture:** Keep all match rules in pure TypeScript domain modules and use Cocos Components only as adapters for input, nodes, animation, and effects. One MatchDirector owns all phase transitions and timers. Use configuration-driven content and object pools for combat entities.

**Tech Stack:** Cocos Creator 3.x, TypeScript, npm, Vitest for pure domain logic, JSON configuration.

## Global Constraints

- Target platform: WeChat Mini Game.
- Player count in MVP: 2–4 including bots.
- Normal attacks, collection, deposit, construction, army attacks, and tower attacks are automatic.
- Player defeat does not eliminate; core destruction eliminates.
- No multiplayer speed-up controls.
- No free-placement building system.
- MVP resources: `material`, `soul`.
- MVP growth routes: `equipment`, `body`, `army`, `economy`, `territory`.

---

## File Map

```text
assets/scripts/domain/MatchRules.ts
assets/scripts/domain/ResourceRules.ts
assets/scripts/domain/BuildRules.ts
assets/scripts/domain/CombatRules.ts
assets/scripts/domain/GrowthRules.ts
assets/scripts/battle/MatchDirector.ts
assets/scripts/battle/WaveDirector.ts
assets/scripts/player/PlayerController.ts
assets/scripts/interaction/AutoInteractSensor.ts
assets/scripts/interaction/ResourceNode.ts
assets/scripts/interaction/DepositZone.ts
assets/scripts/interaction/BuildSite.ts
assets/scripts/combat/AutoCombat.ts
assets/scripts/combat/TargetSelector.ts
assets/scripts/base/BaseCore.ts
assets/scripts/base/Territory.ts
assets/scripts/growth/GrowthSystem.ts
assets/scripts/army/Squad.ts
assets/scripts/ai/BotBrain.ts
assets/scripts/ai/MonsterBrain.ts
assets/scripts/config/ConfigLoader.ts
tests/domain/*.test.ts
```

### Task 1: Project foundation and domain test harness

**Files:**
- Create: `package.json`
- Create: `vitest.config.ts`
- Create: `assets/scripts/domain/MatchRules.ts`
- Test: `tests/domain/MatchRules.test.ts`

**Interfaces:**
- Produces: `createMatchRules(playerCount: number): MatchRules`
- `MatchRules = { playerCount, waveCount, mapScale, gatherSeconds, finalSeconds, threatLevels }`

- [ ] **Step 1: Write failing tests** for exact 2, 4 player mappings and invalid player counts.
- [ ] **Step 2: Run** `npm test -- MatchRules` and verify the tests fail because `createMatchRules` does not exist.
- [ ] **Step 3: Implement** the exact mapping from `docs/05_match_flow.md`; reject counts outside 2–8.
- [ ] **Step 4: Run** `npm test -- MatchRules` and require all tests to pass.
- [ ] **Step 5: Commit** with `feat: add dynamic match rules`.

### Task 2: Resource inventory and auto transfer rules

**Files:**
- Create: `assets/scripts/domain/ResourceRules.ts`
- Test: `tests/domain/ResourceRules.test.ts`

**Interfaces:**
- Produces: `CarriedInventory`, `StoredInventory`, `collectResource()`, `depositResource()`, `dropOnDefeat()`.
- `dropOnDefeat()` must drop exactly 35% rounded down per resource and leave the remainder carried at zero after respawn transfer semantics are applied.

- [ ] Write tests for capacity, partial collection, deposit, and 35% drop.
- [ ] Run failing tests.
- [ ] Implement minimal pure functions with no Cocos imports.
- [ ] Run tests and verify pass.
- [ ] Commit `feat: add resource transfer rules`.

### Task 3: Auto interaction sensor

**Files:**
- Create: `assets/scripts/interaction/AutoInteractSensor.ts`
- Create: `assets/scripts/interaction/ResourceNode.ts`
- Create: `assets/scripts/interaction/DepositZone.ts`
- Test: `tests/domain/AutoInteractionPriority.test.ts`

**Interfaces:**
- `AutoInteractSensor.setCandidates(candidates: InteractableCandidate[]): void`
- `AutoInteractSensor.getActive(): InteractableCandidate | null`
- Priority order: own deposit > combat lock > build site > rare resource > normal resource.

- [ ] Write priority tests using plain candidate objects.
- [ ] Verify tests fail.
- [ ] Implement pure priority selector in domain helper and thin Cocos sensor adapter.
- [ ] Verify entering/leaving radius starts/stops interaction without button input.
- [ ] Commit `feat: add proximity auto interaction`.

### Task 4: Build rules and automatic construction

**Files:**
- Create: `assets/scripts/domain/BuildRules.ts`
- Create: `assets/scripts/interaction/BuildSite.ts`
- Test: `tests/domain/BuildRules.test.ts`

**Interfaces:**
- `applyDeposit(site, inventory, amountPerTick): BuildSiteState`
- `advanceBuild(site, deltaSeconds): BuildSiteState`
- States: `empty | funding | building | complete | upgrading`.

- [ ] Test that funding automatically switches to building at exact cost.
- [ ] Test leaving the zone pauses transfer but not existing construction timer.
- [ ] Test completion unlocks the building effect exactly once.
- [ ] Implement and run tests.
- [ ] Commit `feat: add automatic build sites`.

### Task 5: Match phase director and wave clock

**Files:**
- Create: `assets/scripts/battle/MatchDirector.ts`
- Create: `assets/scripts/battle/MatchPhase.ts`
- Create: `assets/scripts/battle/WaveDirector.ts`
- Test: `tests/domain/MatchPhase.test.ts`

**Interfaces:**
- Phases: `Gather`, `Warning`, `Assault`, `GrowthChoice`, `FinalCollapse`, `Finished`.
- Only `MatchDirector` may change phase.

- [ ] Write deterministic timer transition tests.
- [ ] Implement one source of truth for the match timer.
- [ ] Bind UI events without embedding timer logic in UI components.
- [ ] Run tests and commit `feat: add match phase director`.

### Task 6: Player movement, auto combat, defeat and respawn

**Files:**
- Create: `assets/scripts/player/PlayerController.ts`
- Create: `assets/scripts/player/RespawnSystem.ts`
- Create: `assets/scripts/combat/AutoCombat.ts`
- Create: `assets/scripts/combat/TargetSelector.ts`
- Create: `assets/scripts/domain/CombatRules.ts`
- Test: `tests/domain/CombatRules.test.ts`

**Interfaces:**
- `selectTarget(self, targets): entityId | null`
- `applyDamage(target, amount): DamageResult`
- `resolvePlayerDefeat(player): RespawnResult`

- [ ] Test automatic nearest-valid-target selection.
- [ ] Test player defeat never returns elimination.
- [ ] Test defeat drops 35% carried resources and returns respawn delay 4–8 seconds.
- [ ] Implement joystick movement and automatic normal attacks.
- [ ] Commit `feat: add auto combat and respawn`.

### Task 7: Base core, territory, and elimination

**Files:**
- Create: `assets/scripts/base/BaseCore.ts`
- Create: `assets/scripts/base/Territory.ts`
- Test: `tests/domain/CoreElimination.test.ts`

**Interfaces:**
- `canDamageCore(waveIndex: number): boolean` — false before Wave 3.
- `resolveCoreDestroyed(ownerId): EliminationResult` — true elimination.

- [ ] Test Wave 1–2 protection and Wave 3 vulnerability.
- [ ] Test only core destruction marks a player eliminated.
- [ ] Implement territory radius and build-slot unlocking.
- [ ] Commit `feat: add territory core elimination`.

### Task 8: Five-route growth system with visible state hooks

**Files:**
- Create: `assets/scripts/domain/GrowthRules.ts`
- Create: `assets/scripts/growth/GrowthSystem.ts`
- Create: `assets/scripts/growth/UpgradeChoice.ts`
- Test: `tests/domain/GrowthRules.test.ts`

**Interfaces:**
- Routes: `equipment | body | army | economy | territory`.
- `rollUpgradeChoices(seed, state): GrowthChoice[3]`.
- `applyGrowthChoice(state, choice): GrowthState`.
- Each choice outputs a `visualDelta` object consumed by presentation code.

- [ ] Test exactly three choices and no duplicate route in one roll.
- [ ] Test body route changes `heroScale` at milestone levels.
- [ ] Test army route changes squad cap.
- [ ] Test territory route changes radius and build slots.
- [ ] Implement visual hooks for weapon tier, hero scale, squad count, resource cart tier, and base tier.
- [ ] Commit `feat: add visible growth routes`.

### Task 9: Squad system and low-cost formation behavior

**Files:**
- Create: `assets/scripts/army/Squad.ts`
- Create: `assets/scripts/army/SquadFormation.ts`

**Interfaces:**
- One squad owns aggregate combat stats plus a bounded list of visual member nodes.
- Members follow formation anchors around hero/base and do not run full-map pathfinding independently.

- [ ] Implement 2/6/12/20 visual-member tiers.
- [ ] Add object pooling for member nodes.
- [ ] Verify army route visibly increases screen presence without proportional AI cost.
- [ ] Commit `feat: add scalable squad visuals`.

### Task 10: Monsters, threat levels, and final boss

**Files:**
- Create: `assets/scripts/ai/MonsterBrain.ts`
- Create: `assets/scripts/battle/SpawnDirector.ts`
- Config: `configs/waves.sample.json`

**Interfaces:**
- Threat levels 1–7 map to monster composition presets.
- Boss threat level 7 uses a distinct large-scale prefab and attack pattern.

- [ ] Implement level 1 basic melee wave.
- [ ] Add ranged and siege archetypes for levels 3–5.
- [ ] Add multi-direction assault for level 6.
- [ ] Add oversized boss for level 7.
- [ ] Verify 2-player 4-wave match maps to threat levels 1/3/5/7.
- [ ] Commit `feat: add normalized threat waves`.

### Task 11: Bots and risk/reward behavior

**Files:**
- Create: `assets/scripts/ai/BotBrain.ts`
- Test: `tests/domain/BotDecision.test.ts`

**Interfaces:**
- Personality `economy` prioritizes resource value, backpack fill, and return timing.
- Personality `raider` adds score for enemies carrying high resources.
- All bots obey the same auto-interaction rules as players.

- [ ] Write decision-score tests for return-home threshold and raid target choice.
- [ ] Implement economy bot.
- [ ] Implement raider bot.
- [ ] Verify bots create PvP contact without cheating vision beyond configured radius.
- [ ] Commit `feat: add economy and raider bots`.

### Task 12: Battle HUD in reference visual language

**Files:**
- Create: `assets/scripts/ui/BattleHud.ts`
- Create prefabs under: `assets/prefabs/ui/`

**Interfaces:**
- HUD receives state snapshots only; it does not modify simulation rules.

- [ ] Build large-block top resource bar.
- [ ] Build center wave countdown banner with red final-10-second state.
- [ ] Build left core/territory cards.
- [ ] Build minimap shell.
- [ ] Build contextual auto-interaction ring and build progress.
- [ ] Build three-card growth choice overlay.
- [ ] Remove any x1.5/x2 speed buttons from multiplayer HUD.
- [ ] Commit `feat: add battle hud visual language`.

### Task 13: Endgame collapse and result screen

**Files:**
- Modify: `assets/scripts/battle/MatchDirector.ts`
- Create: `assets/scripts/battle/FinalCollapse.ts`
- Create: `assets/scripts/ui/ResultPanel.ts`
- Test: `tests/domain/FinalCollapse.test.ts`

**Interfaces:**
- `FinalCollapse` stops resource respawns, removes core protection, activates center objective, and ends on one core remaining.

- [ ] Test collapse trigger after last assault.
- [ ] Test win condition equals exactly one non-eliminated core.
- [ ] Implement center objective building-damage buff.
- [ ] Add winner growth recap: hero tier, army tier, territory tier, main route.
- [ ] Commit `feat: add final collapse and victory`.

### Task 14: Performance and leak pass

**Files:**
- Modify pooled entity systems created above.
- Create: `docs/performance-checklist.md`

**Interfaces:**
- Reuse monster, projectile, floating text, resource-fly, and squad-member nodes.

- [ ] Run a 15-minute automated bot match.
- [ ] Record active node counts at minutes 1, 5, 10, 15 and ensure no unbounded growth after waves despawn.
- [ ] Lower far-AI tick frequency when distance exceeds combat relevance threshold.
- [ ] Verify low-quality mode targets stable 30 FPS on intended WeChat test device.
- [ ] Commit `perf: stabilize long battle sessions`.

### Task 15: Human validation build

**Files:**
- Create: `docs/playtest-script.md`
- Create: `docs/playtest-results-template.md`

**Interfaces:**
- No new game feature in this task.

- [ ] Build a 2-player and 4-player bot-enabled test package.
- [ ] Run the five acceptance observations in `docs/09_acceptance_criteria.md`.
- [ ] Record confusion points without explaining controls first.
- [ ] Only after results, decide whether to unlock the remaining five growth routes.
- [ ] Commit `test: prepare mvp human validation`.

## Self-review result

- Core eight principles covered: yes.
- Auto collection/deposit/build covered: Tasks 2–4.
- PvP non-elimination + core elimination covered: Tasks 6–7.
- Dynamic match length covered: Tasks 1 and 5.
- Visible giant growth covered: Tasks 8–9 and UI Task 12.
- Wave visual escalation covered: Task 10.
- Final battle royale outcome covered: Task 13.
- Performance and playtest gates covered: Tasks 14–15.
- No placeholders remain in required MVP scope.
