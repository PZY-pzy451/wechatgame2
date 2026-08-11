import {
  BotBrain,
  type BotAction,
  type BotDecision,
  type BotPersonality,
} from '../ai/BotBrain';
import {
  MonsterBrain,
  type MonsterArchetype,
  type MonsterTargetKind,
} from '../ai/MonsterBrain';
import { visualMemberCountForArmyLevel } from '../army/Squad';
import { canDamageCore } from '../base/BaseCore';
import { deriveActiveSkillProfile } from '../domain/AbilityRules';
import { divineWeaponProfile, isEmpoweredWeaponHit } from '../domain/DivineWeaponRules';
import {
  advanceCenterCapture,
  createFinalCollapse,
  getBuildingDamageMultiplier,
  getFinalPressureMultiplier,
  removeDestroyedCore,
  resolveFinalWinner,
  type FinalCollapseState,
} from '../battle/FinalCollapse';
import { MatchDirector, type MatchSnapshot } from '../battle/MatchDirector';
import { MatchPhase } from '../battle/MatchPhase';
import { createSpawnPlan, type AssaultDirection } from '../battle/SpawnDirector';
import {
  advanceBuild,
  applyDeposit as applyBuildDeposit,
  beginUpgrade,
  createBuildSite,
  getBuildFundingState,
  type BuildSiteState,
  type BuildingType,
} from '../domain/BuildRules';
import { automaticBuildingLevelCap } from '../domain/AutomaticBuildingUpgradeRules';
import {
  deriveBuildingEffects,
  selectActiveBuildSites,
} from '../domain/BuildingEffectRules';
import {
  advanceBuildCommitment,
  createBuildCommitmentState,
  sortBuildSitesByPriority,
  type BuildCommitmentState,
} from '../domain/BuildPriority';
import {
  deriveCatchupState,
  type CatchupContender,
  type CatchupState,
} from '../domain/ComebackRules';
import { chooseAssaultBotIntent } from '../domain/BotAssaultStrategy';
import {
  botArrivalRadius,
  planBotSteeringInput,
  shouldLockCombatFacing,
} from '../domain/BotSteeringPlanner';
import {
  chooseBotGrowthRoute,
  shouldBotActivateSkill,
  shouldBotRetreat,
} from '../domain/BotTacticalPlanner';
import {
  canCollectDefeatDrop,
  createDefeatDropLifecycle,
  defeatDropPhase,
  defeatDropTimeRemaining,
} from '../domain/DefeatDropRules';
import {
  GROWTH_TIMEOUT_REVEAL_SECONDS,
  growthChoiceSecondsForWave,
  orderGrowthChoicesForPresentation,
  selectGrowthTimeoutChoice,
  shouldRevealGrowthTimeout,
} from '../domain/GrowthDecisionRules';
import {
  applyGrowthChoice,
  createGrowthState,
  ensureGrowthRouteOffered,
  rollUpgradeChoices,
  type GrowthChoice,
  type GrowthRoute,
  type GrowthState,
} from '../domain/GrowthRules';
import {
  applyGrowthDamageReduction,
  calculateSquadDamage,
  repairCore,
  selectCleaveTargets,
} from '../domain/GrowthCombatRules';
import { createMatchRules, type MatchRules } from '../domain/MatchRules';
import { paceProfileScale, type PaceProfile } from '../domain/PaceProfile';
import { allocateMonsterTarget } from '../domain/MonsterTargetAllocator';
import { planMonsterSpawnPosition } from '../domain/MonsterSpawnPlanner';
import {
  deriveFacing,
  resolveLocomotionAction,
  type ActorAction,
  type Facing,
} from '../domain/PresentationState';
import {
  createPlaytestTelemetry,
  recordPlaytestCatchupActivity,
  recordPlaytestCatchupBonusMaterial,
  recordPlaytestEvent,
  recordPlaytestGrowthDecision,
  snapshotPlaytestTelemetry,
  type GrowthDecisionSource,
  type PlaytestTelemetry,
  type PlaytestTelemetrySnapshot,
} from '../domain/PlaytestTelemetry';
import type { ResourceEventFields } from '../domain/VisualEventTypes';
import { allocateContestedResource } from '../domain/ResourceCompetitionRules';
import {
  planRecoveryObjective,
  type RecoveryObjective,
} from '../domain/RecoveryObjectivePlanner';
import {
  collectResource,
  depositResource,
  dropOnDefeat,
  type CarriedInventory,
  type ResourceType,
  type StoredInventory,
} from '../domain/ResourceRules';
import {
  createResourceContributionState,
  heroFormStats,
  recordResourceDeposit,
  type ResourceContributionState,
} from '../domain/ResourceGrowthRules';

export type TeamId = 'blue' | 'red' | 'amber' | 'violet';

export interface WorldPoint {
  readonly x: number;
  readonly y: number;
}

export interface LocalPlayerSnapshot {
  readonly id: TeamId;
  readonly spawnSlot: TeamId;
  readonly botPersonality: BotPersonality;
  readonly displayName: string;
  readonly position: WorldPoint;
  readonly homePosition: WorldPoint;
  readonly hp: number;
  readonly maxHp: number;
  readonly coreHp: number;
  readonly maxCoreHp: number;
  readonly carried: CarriedInventory;
  readonly stored: StoredInventory;
  readonly resourceContribution: ResourceContributionState;
  readonly growth: GrowthState;
  readonly armyVisualCount: number;
  readonly respawnRemaining: number;
  readonly eliminated: boolean;
  readonly totalDeposited: number;
  readonly mainRoute: GrowthRoute | null;
  readonly facing: Facing;
  readonly actionState: ActorAction;
  readonly actionStartedAt: number;
  readonly activeSkillCooldown: number;
  readonly retreatCooldown: number;
  readonly retreatChargeRemaining: number;
  readonly retreatState: 'ready' | 'charging' | 'traveling' | 'cooldown';
  readonly buildPriority: BuildingType;
  readonly buildCommitmentRemaining: number;
  readonly delayedBuildTypes: readonly BuildingType[];
  readonly recoveryObjective: RecoveryObjective | null;
  readonly catchupActive: boolean;
  readonly catchupGatherMultiplier: 1 | 1.15;
  readonly botIntent: BotAction | 'defend' | null;
  readonly botIntentTargetId: string | null;
  readonly combatTargetId: string | null;
  readonly weaponAttackSequence: number;
  readonly weaponEmpowered: boolean;
}

export interface LocalResourceSnapshot {
  readonly id: string;
  readonly type: ResourceType;
  readonly rare: boolean;
  readonly position: WorldPoint;
  readonly remaining: number;
  readonly maxAmount: number;
  readonly respawnRemaining: number;
  readonly sourceKind: 'world' | 'defeat-drop';
  readonly droppedByTeamId: TeamId | null;
  readonly pickupPriorityTeamId: TeamId | null;
  readonly pickupPriorityRemaining: number;
  readonly expiresRemaining: number | null;
}

export interface LocalBuildingSnapshot {
  readonly id: string;
  readonly teamId: TeamId;
  readonly buildingType: BuildingType;
  readonly position: WorldPoint;
  readonly phase: BuildSiteState['phase'];
  readonly level: number;
  readonly progressRatio: number;
  readonly materialFundedRatio: number;
  readonly soulFundedRatio: number;
  readonly nextRequiredResource: ResourceType | null;
  readonly hp: number;
  readonly maxHp: number;
}

export interface LocalMonsterSnapshot {
  readonly id: string;
  readonly archetype: MonsterArchetype;
  readonly position: WorldPoint;
  readonly hp: number;
  readonly maxHp: number;
  readonly visualScale: number;
  readonly targetTeamId: TeamId;
  readonly targetKind: MonsterTargetKind;
  readonly targetId: string;
  readonly facing: Facing;
  readonly actionState: ActorAction;
  readonly actionStartedAt: number;
}

export type MatchEventCode =
  | 'COLLECT'
  | 'DEPOSIT'
  | 'BUILD_FUNDED'
  | 'BUILD_COMPLETE'
  | 'BUILD_PRIORITY_CHANGED'
  | 'BUILD_DESTROYED'
  | 'RECOVERY_OBJECTIVE_ASSIGNED'
  | 'RECOVERY_OBJECTIVE_REACHED'
  | 'ACTIVE_SKILL'
  | 'RETREAT_STARTED'
  | 'RETREAT_INTERRUPTED'
  | 'RETREAT_COMPLETE'
  | 'WAVE_WARNING'
  | 'WAVE_SPAWN'
  | 'GROWTH_APPLIED'
  | 'FORM_STAGE_UP'
  | 'PLAYER_DEFEATED'
  | 'RESOURCE_DROPPED'
  | 'RESOURCE_PICKED_UP'
  | 'RESOURCE_EXPIRED'
  | 'CORE_DAMAGED'
  | 'CORE_DESTROYED'
  | 'CENTER_CLAIMED'
  | 'FINAL_PRESSURE'
  | 'MATCH_FINISHED';

export interface LocalMatchEvent {
  readonly serial: number;
  readonly atSeconds: number;
  readonly code: MatchEventCode;
  readonly teamId?: TeamId;
  readonly value?: number;
  readonly resourceType?: ResourceEventFields['resourceType'];
  readonly sourceId?: string;
  readonly targetId?: string;
  readonly sourcePosition?: WorldPoint;
  readonly targetPosition?: WorldPoint;
  readonly message: string;
}

export interface LocalMatchSnapshot {
  readonly elapsedSeconds: number;
  readonly paceProfile: PaceProfile;
  readonly match: MatchSnapshot;
  readonly nextThreatLevel: number | null;
  readonly teamIds: readonly TeamId[];
  readonly players: Readonly<Record<TeamId, LocalPlayerSnapshot>>;
  readonly resources: readonly LocalResourceSnapshot[];
  readonly buildings: readonly LocalBuildingSnapshot[];
  readonly monsters: readonly LocalMonsterSnapshot[];
  readonly incomingWave: {
    readonly directions: readonly AssaultDirection[];
    readonly featuredArchetypes: readonly MonsterArchetype[];
    readonly totalCount: number;
  } | null;
  readonly pendingGrowthChoices: Readonly<Record<TeamId, readonly GrowthChoice[]>>;
  readonly growthDecisions: Readonly<Record<TeamId, GrowthDecisionSnapshot>>;
  readonly centerObjectiveOwnerId: TeamId | null;
  readonly centerCaptureTeamId: TeamId | null;
  readonly centerCaptureProgress: number;
  readonly survivingCoreIds: readonly TeamId[];
  readonly winnerId: TeamId | null;
  readonly events: readonly LocalMatchEvent[];
  readonly playtestTelemetry: PlaytestTelemetrySnapshot;
  readonly interactionMode: 'proximity-only';
}

export interface GrowthDecisionSnapshot {
  readonly autoRoute: GrowthRoute | null;
  readonly autoCardSlot: 0 | 1 | 2 | null;
  readonly autoChoiceVisible: boolean;
  readonly autoChoiceInSeconds: number;
}

export interface LocalMatchSimulationOptions {
  readonly seed?: number;
  readonly botTeams?: readonly TeamId[];
  readonly phaseDurationScale?: number;
  readonly playerCount?: 2 | 4;
  readonly paceProfile?: PaceProfile;
  /** Balance-diagnostic input. It is intentionally not exposed through QA URLs. */
  readonly spawnRotation?: 0 | 1 | 2 | 3;
  /** Balance-diagnostic input. It is intentionally not exposed through QA URLs. */
  readonly botPersonalities?: Partial<Record<TeamId, BotPersonality>>;
  /** Causal-diagnostic input. It is intentionally not exposed through QA URLs. */
  readonly forcedGrowthRoutes?: Partial<Record<TeamId, GrowthRoute>>;
}

interface MutablePlayer {
  id: TeamId;
  spawnSlot: TeamId;
  botPersonality: BotPersonality;
  displayName: string;
  position: WorldPoint;
  homePosition: WorldPoint;
  hp: number;
  maxHp: number;
  coreHp: number;
  maxCoreHp: number;
  coreDamageBands: Set<75 | 50 | 25>;
  carried: CarriedInventory;
  stored: StoredInventory;
  resourceContribution: ResourceContributionState;
  growth: GrowthState;
  respawnRemaining: number;
  eliminated: boolean;
  totalDeposited: number;
  totalRouteLevels: Record<GrowthRoute, number>;
  moveInput: WorldPoint;
  attackCooldown: number;
  facing: Facing;
  actionState: ActorAction;
  actionStartedAt: number;
  actionStateUntil: number;
  previousPosition: WorldPoint;
  activeSkillCooldown: number;
  retreatCooldown: number;
  retreatChargeRemaining: number;
  retreatDestination: WorldPoint | null;
  buildPriority: BuildingType;
  buildCommitment: BuildCommitmentState;
  recoveryObjective: RecoveryObjective | null;
  botIntent: BotAction | 'defend' | null;
  botIntentTargetId: string | null;
  combatTargetId: string | null;
  weaponAttackSequence: number;
  weaponEmpoweredUntil: number;
}

interface BotGatherCommitment {
  readonly targetId: string;
  readonly untilSeconds: number;
}

interface MutableResource {
  id: string;
  type: ResourceType;
  rare: boolean;
  position: WorldPoint;
  remaining: number;
  maxAmount: number;
  respawnRemaining: number;
  respawns: boolean;
  sourceKind: 'world' | 'defeat-drop';
  droppedByTeamId: TeamId | null;
  pickupPriorityTeamId: TeamId | null;
  pickupPriorityUntil: number;
  expiresAt: number | null;
  lastCollectorTeamId: TeamId | null;
  pickupAnnounced: boolean;
}

interface MutableBuilding {
  teamId: TeamId;
  position: WorldPoint;
  state: BuildSiteState;
  previousLevel: number;
  hp: number;
  maxHp: number;
}

interface MutableMonster {
  id: string;
  archetype: MonsterArchetype;
  position: WorldPoint;
  hp: number;
  maxHp: number;
  visualScale: number;
  targetTeamId: TeamId;
  targetKind: MonsterTargetKind;
  targetId: string;
  attackCooldown: number;
  thinkCooldown: number;
  facing: Facing;
  actionState: ActorAction;
  actionStartedAt: number;
  actionStateUntil: number;
  previousPosition: WorldPoint;
  removalAt: number | null;
  retreatTarget: WorldPoint | null;
  attackSequence: number;
}

interface MonsterRuntimeTarget {
  readonly id: string;
  readonly kind: MonsterTargetKind;
  readonly position: WorldPoint;
  readonly teamId: TeamId;
  readonly player?: MutablePlayer;
  readonly building?: MutableBuilding;
}

const ALL_TEAM_IDS: readonly TeamId[] = ['blue', 'red', 'amber', 'violet'];
const MAP_BOUNDS = { minX: -580, maxX: 580, minY: -260, maxY: 240 } as const;
const MOVE_SPEED = 215;
const RETREAT_CHARGE_SECONDS = 0.75;
const RETREAT_COOLDOWN_SECONDS = 12;
const RETREAT_TRAVEL_SPEED = 720;
const COLLECTION_RADIUS = 46;
const DEPOSIT_RADIUS = 108;
const CENTER = { x: 0, y: 0 } as const;
const MONSTER_BRAINS: Readonly<Record<MonsterArchetype, MonsterBrain>> = {
  melee: new MonsterBrain('melee'),
  ranged: new MonsterBrain('ranged'),
  siege: new MonsterBrain('siege'),
  elite: new MonsterBrain('elite'),
  boss: new MonsterBrain('boss'),
};

const RESOURCE_LAYOUT: readonly Omit<
  MutableResource,
  | 'remaining'
  | 'respawnRemaining'
  | 'respawns'
  | 'sourceKind'
  | 'droppedByTeamId'
  | 'pickupPriorityTeamId'
  | 'pickupPriorityUntil'
  | 'expiresAt'
  | 'lastCollectorTeamId'
  | 'pickupAnnounced'
>[] = [
  { id: 'material-west', type: 'material', rare: false, position: { x: -275, y: -105 }, maxAmount: 240 },
  { id: 'material-east', type: 'material', rare: false, position: { x: 275, y: 105 }, maxAmount: 240 },
  { id: 'material-north', type: 'material', rare: false, position: { x: -90, y: 170 }, maxAmount: 220 },
  { id: 'material-south', type: 'material', rare: false, position: { x: 90, y: -170 }, maxAmount: 220 },
  { id: 'soul-center-a', type: 'soul', rare: true, position: { x: -55, y: 30 }, maxAmount: 150 },
  { id: 'soul-center-b', type: 'soul', rare: true, position: { x: 55, y: -30 }, maxAmount: 150 },
];

const BUILD_LAYOUT: Readonly<Record<TeamId, readonly WorldPoint[]>> = {
  blue: [
    { x: -515, y: -40 },
    { x: -350, y: -205 },
    { x: -515, y: -220 },
  ],
  red: [
    { x: 515, y: 40 },
    { x: 350, y: 205 },
    { x: 515, y: 220 },
  ],
  amber: [
    { x: -515, y: 40 },
    { x: -350, y: 205 },
    { x: -515, y: 220 },
  ],
  violet: [
    { x: 515, y: -40 },
    { x: 350, y: -205 },
    { x: 515, y: -220 },
  ],
};

const HOME_POSITIONS: Readonly<Record<TeamId, WorldPoint>> = {
  blue: { x: -445, y: -135 },
  red: { x: 445, y: 135 },
  amber: { x: -445, y: 135 },
  violet: { x: 445, y: -135 },
};

const DEFAULT_BOT_PERSONALITIES: Readonly<Record<TeamId, BotPersonality>> = {
  blue: 'economy',
  red: 'raider',
  amber: 'economy',
  violet: 'raider',
};

const BUILD_CONFIGS: readonly {
  readonly buildingType: BuildingType;
  readonly material: number;
  readonly soul: number;
  readonly seconds: number;
}[] = [
  { buildingType: 'tower', material: 45, soul: 0, seconds: 4 },
  { buildingType: 'barracks', material: 70, soul: 10, seconds: 5 },
  { buildingType: 'territoryMarker', material: 90, soul: 20, seconds: 6 },
];

export class LocalMatchSimulation {
  private readonly seed: number;
  private readonly paceProfile: PaceProfile;
  private readonly teamIds: readonly TeamId[];
  private readonly botTeams: ReadonlySet<TeamId>;
  private readonly director: MatchDirector;
  private readonly rules: MatchRules;
  private readonly players: Record<TeamId, MutablePlayer>;
  private readonly resources: MutableResource[];
  private readonly buildings: MutableBuilding[];
  private monsters: MutableMonster[] = [];
  private readonly pendingGrowthChoices: Record<TeamId, GrowthChoice[]> = {
    blue: [],
    red: [],
    amber: [],
    violet: [],
  };
  private readonly growthChoiceStartedAt: Record<TeamId, number> = {
    blue: 0,
    red: 0,
    amber: 0,
    violet: 0,
  };
  private readonly brains: Record<TeamId, BotBrain>;
  private readonly forcedGrowthRoutes: Partial<Record<TeamId, GrowthRoute>>;
  private readonly spawnSlots: Record<TeamId, TeamId>;
  private finalCollapse: FinalCollapseState | null = null;
  private winnerId: TeamId | null = null;
  private elapsedSeconds = 0;
  private eventSerial = 0;
  private readonly events: LocalMatchEvent[] = [];
  private playtestTelemetry: PlaytestTelemetry;
  private catchupStates: Record<TeamId, CatchupState> = {
    blue: inactiveCatchupState(),
    red: inactiveCatchupState(),
    amber: inactiveCatchupState(),
    violet: inactiveCatchupState(),
  };
  private readonly botGatherCommitments: Record<TeamId, BotGatherCommitment | null> = {
    blue: null,
    red: null,
    amber: null,
    violet: null,
  };
  private monsterSerial = 0;
  private dropSerial = 0;
  private botTacticalTickRemaining = 0;
  private readonly growthTimeoutRevealSeconds: number;

  public constructor(options: LocalMatchSimulationOptions = {}) {
    this.paceProfile = options.paceProfile ?? 'standard';
    const scale = (options.phaseDurationScale ?? 1) * paceProfileScale(this.paceProfile);
    if (!Number.isFinite(scale) || scale <= 0) {
      throw new RangeError(`phaseDurationScale must be finite and positive; received ${scale}`);
    }
    this.seed = options.seed ?? 1;
    this.growthTimeoutRevealSeconds = GROWTH_TIMEOUT_REVEAL_SECONDS * scale;
    const playerCount = options.playerCount ?? 2;
    this.teamIds = ALL_TEAM_IDS.slice(0, playerCount);
    const spawnRotation = options.spawnRotation ?? 0;
    if (!Number.isInteger(spawnRotation) || spawnRotation < 0 || spawnRotation > 3) {
      throw new RangeError(`spawnRotation must be an integer from 0 to 3; received ${spawnRotation}`);
    }
    this.spawnSlots = createSpawnSlots(this.teamIds, spawnRotation);
    const personalities = { ...DEFAULT_BOT_PERSONALITIES, ...options.botPersonalities };
    this.brains = {
      blue: new BotBrain(personalities.blue, { visionRadius: 360 }),
      red: new BotBrain(personalities.red, { visionRadius: 360 }),
      amber: new BotBrain(personalities.amber, { visionRadius: 360 }),
      violet: new BotBrain(personalities.violet, { visionRadius: 360 }),
    };
    this.forcedGrowthRoutes = { ...options.forcedGrowthRoutes };
    this.playtestTelemetry = createPlaytestTelemetry(this.teamIds);
    this.botTeams = new Set(options.botTeams ?? ['red']);
    const baseRules = createMatchRules(playerCount);
    this.rules = {
      ...baseRules,
      gatherSeconds: baseRules.gatherSeconds * scale,
      finalSeconds: baseRules.finalSeconds * scale,
    };
    this.director = new MatchDirector(this.rules, {
      warningSeconds: 8 * scale,
      growthChoiceSeconds: growthChoiceSecondsForWave(2, scale),
      firstGrowthChoiceSeconds: growthChoiceSecondsForWave(1, scale),
      assaultSecondsByThreat: {
        1: 30 * scale,
        2: 32 * scale,
        3: 35 * scale,
        4: 38 * scale,
        5: 42 * scale,
        6: 46 * scale,
        7: 50 * scale,
      },
    });
    this.players = {
      blue: this.createPlayer('blue', '青霄守界者', { x: -445, y: -135 }),
      red: this.createPlayer('red', '赤魇掠夺者', { x: 445, y: 135 }),
      amber: this.createPlayer('amber', '玄甲镇山者', { x: -445, y: 135 }),
      violet: this.createPlayer('violet', '紫宸逐月者', { x: 445, y: -135 }),
    };
    for (const teamId of ALL_TEAM_IDS) {
      if (this.teamIds.includes(teamId)) continue;
      this.players[teamId].eliminated = true;
      this.players[teamId].coreHp = 0;
    }
    this.resources = RESOURCE_LAYOUT.map((resource) => ({
      ...resource,
      position: { ...resource.position },
      remaining: resource.maxAmount,
      respawnRemaining: 0,
      respawns: true,
      sourceKind: 'world',
      droppedByTeamId: null,
      pickupPriorityTeamId: null,
      pickupPriorityUntil: 0,
      expiresAt: null,
      lastCollectorTeamId: null,
      pickupAnnounced: false,
    }));
    this.buildings = this.teamIds.flatMap((teamId) =>
      BUILD_CONFIGS.map((config, index) => ({
        teamId,
        position: { ...BUILD_LAYOUT[this.spawnSlots[teamId]][index] },
        state: createBuildSite({
          id: `${teamId}-${config.buildingType}`,
          buildingType: config.buildingType,
          cost: { material: config.material, soul: config.soul },
          buildSeconds: config.seconds,
        }),
        previousLevel: 0,
        hp: 0,
        maxHp: buildingMaximumHp(config.buildingType, 1),
      })),
    );
  }

  public setMoveInput(teamId: TeamId, input: WorldPoint): void {
    const length = Math.hypot(input.x, input.y);
    if (!Number.isFinite(length)) throw new RangeError('move input must be finite');
    this.players[teamId].moveInput = length > 1
      ? { x: input.x / length, y: input.y / length }
      : { x: input.x, y: input.y };
  }

  public chooseGrowth(
    teamId: TeamId,
    route: GrowthRoute,
    source: GrowthDecisionSource = this.botTeams.has(teamId) ? 'bot' : 'player',
  ): boolean {
    const player = this.players[teamId];
    const choices = this.pendingGrowthChoices[teamId];
    const cardSlot = choices.findIndex((candidate) => candidate.route === route);
    const choice = choices[cardSlot];
    if (choice === undefined || player.eliminated) return false;
    const previousMaximumHp = player.maxHp;
    const previousWeaponTier = player.growth.weaponTier;
    player.growth = applyGrowthChoice(player.growth, choice);
    if (player.growth.weaponTier !== previousWeaponTier) player.weaponAttackSequence = 0;
    player.carried = { ...player.carried, capacity: player.growth.carryCapacity };
    player.maxHp = this.maximumPlayerHp(player);
    player.hp = Math.min(player.maxHp, player.hp + Math.max(0, player.maxHp - previousMaximumHp));
    player.totalRouteLevels[route] += 1;
    this.pendingGrowthChoices[teamId] = [];
    this.playtestTelemetry = recordPlaytestGrowthDecision(this.playtestTelemetry, teamId, {
      source,
      decisionSeconds: Math.max(0, this.elapsedSeconds - this.growthChoiceStartedAt[teamId]),
      cardSlot: cardSlot as 0 | 1 | 2,
    });
    this.emit({
      code: 'GROWTH_APPLIED',
      message: `${player.displayName}选择${route}成长`,
      teamId,
      value: choice.nextLevel,
    });
    return true;
  }

  public activateSkill(teamId: TeamId): boolean {
    const player = this.players[teamId];
    const profile = deriveActiveSkillProfile(player.growth);
    if (
      profile === null ||
      player.eliminated ||
      player.respawnRemaining > 0 ||
      player.activeSkillCooldown > 0 ||
      this.pendingGrowthChoices[teamId].length > 0 ||
      player.retreatChargeRemaining > 0 ||
      player.retreatDestination !== null
    ) return false;

    const targets: Array<
      | { readonly kind: 'monster'; readonly id: string; readonly position: WorldPoint; readonly monster: MutableMonster }
      | { readonly kind: 'player'; readonly id: TeamId; readonly position: WorldPoint; readonly player: MutablePlayer }
    > = [
      ...this.monsters
        .filter((monster) => monster.hp > 0)
        .map((monster) => ({ kind: 'monster' as const, id: monster.id, position: monster.position, monster })),
      ...this.activeEnemies(teamId)
        .filter((enemy) => enemy.respawnRemaining <= 0)
        .map((enemy) => ({ kind: 'player' as const, id: enemy.id, position: enemy.position, player: enemy })),
    ]
      .filter((target) => distance(player.position, target.position) <= profile.range)
      .sort(
        (left, right) =>
          distance(player.position, left.position) - distance(player.position, right.position) ||
          left.id.localeCompare(right.id),
      )
      .slice(0, profile.targetCount);

    const canRestoreSelf = profile.selfHeal > 0 && player.hp < player.maxHp;
    const canRepairCore = profile.coreRepair > 0 && player.coreHp < player.maxCoreHp;
    if (targets.length === 0 && !canRestoreSelf && !canRepairCore) return false;

    for (const target of targets) {
      if (target.kind === 'monster') {
        target.monster.hp = Math.max(0, target.monster.hp - profile.damage);
        if (target.monster.hp > 0) this.startHurt(target.monster, 0.25);
        continue;
      }
      const damage = applyGrowthDamageReduction(profile.damage, target.player.growth.damageReduction);
      this.interruptRetreatCharge(target.player);
      target.player.hp = Math.max(0, target.player.hp - damage);
      if (target.player.hp <= 0) this.defeatPlayer(target.player, teamId);
      else this.startHurt(target.player, 0.25);
    }
    player.hp = Math.min(player.maxHp, player.hp + profile.selfHeal);
    player.coreHp = Math.min(player.maxCoreHp, player.coreHp + profile.coreRepair);
    player.activeSkillCooldown = profile.cooldownSeconds;
    player.moveInput = { x: 0, y: 0 };
    this.startAction(player, 'skill', 0.7);
    this.stageDefeatedMonsters();
    this.emit({
      code: 'ACTIVE_SKILL',
      message: `${player.displayName}释放${profile.route}界印`,
      teamId,
      value: targets.length,
      sourceId: player.id,
      targetId: targets[0]?.id,
      sourcePosition: { ...player.position },
      targetPosition: targets[0] === undefined ? { ...player.homePosition } : { ...targets[0].position },
    });
    return true;
  }

  public requestRetreat(teamId: TeamId): boolean {
    const player = this.players[teamId];
    if (
      player.eliminated ||
      player.respawnRemaining > 0 ||
      player.retreatCooldown > 0 ||
      this.pendingGrowthChoices[teamId].length > 0 ||
      player.retreatChargeRemaining > 0 ||
      player.retreatDestination !== null
    ) return false;
    player.moveInput = { x: 0, y: 0 };
    player.retreatChargeRemaining = RETREAT_CHARGE_SECONDS;
    player.retreatCooldown = RETREAT_COOLDOWN_SECONDS;
    this.startAction(player, 'retreatCharge', RETREAT_CHARGE_SECONDS);
    this.emit({
      code: 'RETREAT_STARTED',
      message: `${player.displayName}开始撤退蓄力`,
      teamId,
      sourceId: player.id,
      targetId: `${teamId}-core`,
      sourcePosition: { ...player.position },
      targetPosition: { ...player.homePosition },
    });
    return true;
  }

  public update(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError(`deltaSeconds must be finite and non-negative; received ${deltaSeconds}`);
    }
    if (this.winnerId !== null || deltaSeconds === 0) return;
    const step = Math.min(deltaSeconds, 0.1);
    let remaining = deltaSeconds;
    while (remaining > 1e-9 && this.winnerId === null) {
      const dt = Math.min(step, remaining);
      this.fixedUpdate(dt);
      remaining -= dt;
    }
  }

  public getSnapshot(): LocalMatchSnapshot {
    const match = this.director.getSnapshot();
    return {
      elapsedSeconds: this.elapsedSeconds,
      paceProfile: this.paceProfile,
      match,
      nextThreatLevel: match.waveNumber < this.rules.waveCount
        ? this.rules.threatLevels[match.waveNumber] ?? null
        : null,
      teamIds: [...this.teamIds],
      players: {
        blue: this.snapshotPlayer(this.players.blue),
        red: this.snapshotPlayer(this.players.red),
        amber: this.snapshotPlayer(this.players.amber),
        violet: this.snapshotPlayer(this.players.violet),
      },
      resources: this.resources.map((resource) => ({
        ...resource,
        position: { ...resource.position },
        pickupPriorityRemaining: resource.pickupPriorityTeamId === null
          ? 0
          : Math.max(0, resource.pickupPriorityUntil - this.elapsedSeconds),
        expiresRemaining: resource.expiresAt === null
          ? null
          : defeatDropTimeRemaining(resource, this.elapsedSeconds),
      })),
      buildings: this.buildings.map((building) => {
        const funding = getBuildFundingState(building.state);
        return {
          id: building.state.id,
          teamId: building.teamId,
          buildingType: building.state.buildingType,
          position: { ...building.position },
          phase: building.state.phase,
          level: building.state.level,
          progressRatio:
            building.state.buildSeconds <= 0
              ? 1
              : building.state.progressSeconds / building.state.buildSeconds,
          ...funding,
          hp: building.hp,
          maxHp: building.maxHp,
        };
      }),
      monsters: this.monsters.map((monster) => ({
        id: monster.id,
        archetype: monster.archetype,
        position: { ...monster.position },
        hp: monster.hp,
        maxHp: monster.maxHp,
        visualScale: monster.visualScale,
        targetTeamId: monster.targetTeamId,
        targetKind: monster.targetKind,
        targetId: monster.targetId,
        facing: monster.facing,
        actionState: monster.actionState,
        actionStartedAt: monster.actionStartedAt,
      })),
      incomingWave: this.describeIncomingWave(match),
      pendingGrowthChoices: {
        blue: this.pendingGrowthChoices.blue.map((choice) => ({ ...choice })),
        red: this.pendingGrowthChoices.red.map((choice) => ({ ...choice })),
        amber: this.pendingGrowthChoices.amber.map((choice) => ({ ...choice })),
        violet: this.pendingGrowthChoices.violet.map((choice) => ({ ...choice })),
      },
      growthDecisions: {
        blue: this.snapshotGrowthDecision('blue', match),
        red: this.snapshotGrowthDecision('red', match),
        amber: this.snapshotGrowthDecision('amber', match),
        violet: this.snapshotGrowthDecision('violet', match),
      },
      centerObjectiveOwnerId: this.asTeamId(this.finalCollapse?.centerObjectiveOwnerId ?? null),
      centerCaptureTeamId: this.asTeamId(this.finalCollapse?.centerCaptureTeamId ?? null),
      centerCaptureProgress: this.finalCollapse?.centerCaptureProgress ?? 0,
      survivingCoreIds: (this.finalCollapse?.survivingCoreIds ?? this.teamIds)
        .map((id) => this.asTeamId(id))
        .filter((id): id is TeamId => id !== null),
      winnerId: this.winnerId,
      events: this.events.map((event) => ({ ...event })),
      playtestTelemetry: snapshotPlaytestTelemetry(this.playtestTelemetry),
      interactionMode: 'proximity-only',
    };
  }

  private describeIncomingWave(match: MatchSnapshot): LocalMatchSnapshot['incomingWave'] {
    if (match.phase !== MatchPhase.Warning) return null;
    const activeTeams = this.teamIds.filter((teamId) => !this.players[teamId].eliminated);
    if (activeTeams.length === 0) return null;
    const plan = createSpawnPlan(match.threatLevel, activeTeams);
    const featuredArchetypes = (['boss', 'siege', 'elite', 'ranged', 'melee'] as const)
      .filter((archetype) => plan.groups.some((group) => group.composition[archetype] > 0))
      .slice(0, 2);
    return {
      directions: [...plan.directions],
      featuredArchetypes,
      totalCount: plan.groups.reduce((sum, group) => sum + group.totalCount, 0),
    };
  }

  private snapshotGrowthDecision(
    teamId: TeamId,
    match: MatchSnapshot,
  ): GrowthDecisionSnapshot {
    const choices = this.pendingGrowthChoices[teamId];
    const choice = selectGrowthTimeoutChoice(choices);
    const slot = choice === null ? -1 : choices.findIndex((candidate) => candidate.route === choice.route);
    return {
      autoRoute: choice?.route ?? null,
      autoCardSlot: slot < 0 ? null : slot as 0 | 1 | 2,
      autoChoiceVisible: choice !== null
        && match.phase === MatchPhase.GrowthChoice
        && shouldRevealGrowthTimeout(match.remainingSeconds, this.growthTimeoutRevealSeconds),
      autoChoiceInSeconds: match.phase === MatchPhase.GrowthChoice
        ? Math.max(0, match.remainingSeconds)
        : 0,
    };
  }

  private fixedUpdate(dt: number): void {
    const before = this.director.getSnapshot();
    this.elapsedSeconds += dt;
    this.updateRespawns(dt);
    this.updatePlayerAbilityTimers(dt);
    this.updateBotTactics(dt);
    this.updateBotInputs(dt);
    this.movePlayers(dt);
    this.updateRecoveryObjectives();
    this.updateBuildPriorities(dt);
    this.updateCatchupStates(dt);
    this.updateResources(dt);
    this.updateDeposits();
    this.updateBuildings(dt);
    this.updateMonsters(dt);
    this.updateAutomaticCombat(dt);
    this.updateCoreRepair(dt);
    this.updateFinalCollapse(dt);
    if (this.winnerId !== null) return;

    this.director.advance(dt);
    const after = this.director.getSnapshot();
    if (
      before.phase === MatchPhase.FinalCollapse
      && before.remainingSeconds > 0
      && after.phase === MatchPhase.FinalCollapse
      && after.remainingSeconds <= 0
    ) {
      this.emit({ code: 'FINAL_PRESSURE', message: '归墟加压：核心伤害翻倍' });
    }
    if (before.phase !== after.phase || before.waveNumber !== after.waveNumber) {
      this.handlePhaseTransition(before, after);
    }
  }

  private createPlayer(id: TeamId, displayName: string, homePosition: WorldPoint): MutablePlayer {
    const spawnSlot = this.spawnSlots[id];
    const resolvedHomePosition = spawnSlot === id ? homePosition : HOME_POSITIONS[spawnSlot];
    return {
      id,
      spawnSlot,
      botPersonality: this.brains[id].personality,
      displayName,
      position: { ...resolvedHomePosition },
      homePosition: { ...resolvedHomePosition },
      hp: 90,
      maxHp: 90,
      coreHp: 600,
      maxCoreHp: 600,
      coreDamageBands: new Set(),
      carried: { material: 0, soul: 0, capacity: 100 },
      stored: { material: 20, soul: 0 },
      resourceContribution: createResourceContributionState(),
      growth: createGrowthState(),
      respawnRemaining: 0,
      eliminated: false,
      totalDeposited: 0,
      totalRouteLevels: { equipment: 0, body: 0, army: 0, economy: 0, territory: 0 },
      moveInput: { x: 0, y: 0 },
      attackCooldown: 0,
      facing: resolvedHomePosition.x < 0 ? 'right' : 'left',
      actionState: 'idle',
      actionStartedAt: 0,
      actionStateUntil: 0,
      previousPosition: { ...resolvedHomePosition },
      activeSkillCooldown: 0,
      retreatCooldown: 0,
      retreatChargeRemaining: 0,
      retreatDestination: null,
      buildPriority: initialBuildPriority(id),
      buildCommitment: createBuildCommitmentState(initialBuildPriority(id)),
      recoveryObjective: null,
      botIntent: null,
      botIntentTargetId: null,
      combatTargetId: null,
      weaponAttackSequence: 0,
      weaponEmpoweredUntil: 0,
    };
  }

  private snapshotPlayer(player: MutablePlayer): LocalPlayerSnapshot {
    const mainRoute = (Object.entries(player.totalRouteLevels) as [GrowthRoute, number][])
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0];
    return {
      id: player.id,
      spawnSlot: player.spawnSlot,
      botPersonality: player.botPersonality,
      displayName: player.displayName,
      position: { ...player.position },
      homePosition: { ...player.homePosition },
      hp: player.hp,
      maxHp: player.maxHp,
      coreHp: player.coreHp,
      maxCoreHp: player.maxCoreHp,
      carried: { ...player.carried },
      stored: { ...player.stored },
      resourceContribution: { ...player.resourceContribution },
      growth: {
        ...player.growth,
        levels: { ...player.growth.levels },
        lastVisualDelta:
          player.growth.lastVisualDelta === null ? null : { ...player.growth.lastVisualDelta },
      },
      armyVisualCount:
        visualMemberCountForArmyLevel(player.growth.levels.army) +
        this.buildingEffectsFor(player.id).squadVisualMembers,
      respawnRemaining: player.respawnRemaining,
      eliminated: player.eliminated,
      totalDeposited: player.totalDeposited,
      mainRoute: mainRoute !== undefined && mainRoute[1] > 0 ? mainRoute[0] : null,
      facing: player.facing,
      actionState: player.actionState,
      actionStartedAt: player.actionStartedAt,
      activeSkillCooldown: player.activeSkillCooldown,
      retreatCooldown: player.retreatCooldown,
      retreatChargeRemaining: player.retreatChargeRemaining,
      retreatState: player.retreatChargeRemaining > 0
        ? 'charging'
        : player.retreatDestination !== null
          ? 'traveling'
          : player.retreatCooldown > 0 ? 'cooldown' : 'ready',
      buildPriority: player.buildPriority,
      buildCommitmentRemaining: player.buildCommitment.remainingSeconds,
      delayedBuildTypes: player.buildCommitment.remainingSeconds > 0
        ? this.buildings
          .filter((building) =>
            building.teamId === player.id
            && building.state.phase !== 'complete'
            && building.state.buildingType !== player.buildPriority
          )
          .map((building) => building.state.buildingType)
        : [],
      recoveryObjective: player.recoveryObjective === null
        ? null
        : { ...player.recoveryObjective, position: { ...player.recoveryObjective.position } },
      catchupActive: this.catchupStates[player.id].active,
      catchupGatherMultiplier: this.catchupStates[player.id].gatherMultiplier,
      botIntent: player.botIntent,
      botIntentTargetId: player.botIntentTargetId,
      combatTargetId: player.combatTargetId,
      weaponAttackSequence: player.weaponAttackSequence,
      weaponEmpowered: this.elapsedSeconds < player.weaponEmpoweredUntil,
    };
  }

  private updateCatchupStates(dt: number): void {
    const previousStates = this.catchupStates;
    const contenders: CatchupContender[] = this.teamIds.map((teamId) => {
      const player = this.players[teamId];
      const growthLevels = Object.values(player.growth.levels)
        .reduce((sum, level) => sum + level, 0);
      const completedBuildingLevels = this.buildings
        .filter((building) => building.teamId === teamId)
        .reduce((sum, building) => sum + building.state.level, 0);
      return {
        teamId,
        growthLevels,
        completedBuildingLevels,
        coreHp: player.coreHp,
        maxCoreHp: player.maxCoreHp,
        eliminated: player.eliminated,
      };
    });
    this.catchupStates = {
      blue: deriveCatchupState(contenders, 'blue'),
      red: deriveCatchupState(contenders, 'red'),
      amber: deriveCatchupState(contenders, 'amber'),
      violet: deriveCatchupState(contenders, 'violet'),
    };
    for (const teamId of this.teamIds) {
      this.playtestTelemetry = recordPlaytestCatchupActivity(
        this.playtestTelemetry,
        teamId,
        previousStates[teamId].active,
        this.catchupStates[teamId].active,
        dt,
      );
    }
  }

  private updateBuildPriorities(dt: number): void {
    for (const teamId of this.teamIds) {
      if (this.botTeams.has(teamId)) continue;
      const player = this.players[teamId];
      if (player.eliminated || player.respawnRemaining > 0) continue;
      const teamBuildings = this.buildings.filter((building) => building.teamId === teamId);
      const nextCommitment = advanceBuildCommitment(
        player.buildCommitment,
        { teamId, position: player.position },
        teamBuildings,
        62,
        dt,
        10,
      );
      player.buildCommitment = nextCommitment;
      player.buildPriority = nextCommitment.preferred;
      if (!nextCommitment.commitmentStarted) continue;
      const target = teamBuildings.find(
        (building) => building.state.id === nextCommitment.activeSiteId,
      );
      this.emit({
        code: 'BUILD_PRIORITY_CHANGED',
        message: `${player.displayName}已锁定建设点`,
        teamId,
        targetId: target?.state.id,
        sourcePosition: { ...player.position },
        targetPosition: target === undefined ? undefined : { ...target.position },
      });
    }
  }

  private updateBotInputs(dt: number): void {
    for (const teamId of this.teamIds) {
      const player = this.players[teamId];
      if (!this.botTeams.has(teamId)) continue;
      if (player.eliminated || player.respawnRemaining > 0) {
        player.botIntent = null;
        player.botIntentTargetId = null;
        player.moveInput = { x: 0, y: 0 };
        continue;
      }
      const goal = this.botGoal(teamId);
      if (
        goal === null
        || shouldLockCombatFacing(player.actionState, this.elapsedSeconds, player.actionStateUntil)
      ) {
        player.moveInput = { x: 0, y: 0 };
        continue;
      }
      const arrivalRadius = botArrivalRadius(player.botIntent, player.botIntentTargetId);
      player.moveInput = planBotSteeringInput({
        position: player.position,
        target: goal,
        previousInput: player.moveInput,
        arrivalRadius,
        slowdownRadius: arrivalRadius + 40,
        deltaSeconds: dt,
      });
    }
  }

  private updateBotTactics(dt: number): void {
    this.botTacticalTickRemaining -= dt;
    if (this.botTacticalTickRemaining > 0) return;
    this.botTacticalTickRemaining += 0.25;
    const match = this.director.getSnapshot();

    for (const teamId of this.teamIds) {
      if (!this.botTeams.has(teamId)) continue;
      const player = this.players[teamId];
      if (player.eliminated || player.respawnRemaining > 0) continue;
      const busy = this.pendingGrowthChoices[teamId].length > 0
        || player.retreatChargeRemaining > 0
        || player.retreatDestination !== null;
      const carriedAmount = player.carried.material + player.carried.soul;
      if (shouldBotRetreat({
        phase: match.phase,
        healthRatio: player.hp / player.maxHp,
        carryRatio: carriedAmount / player.carried.capacity,
        distanceToHome: distance(player.position, player.homePosition),
        secondsUntilAssault: match.remainingSeconds,
        retreatReady: player.retreatCooldown <= 0,
        isBusy: busy,
      })) {
        this.requestRetreat(teamId);
        continue;
      }

      const profile = deriveActiveSkillProfile(player.growth);
      if (profile === null) continue;
      const effectiveTargetCount = this.monsters.filter(
        (monster) => monster.hp > 0 && distance(player.position, monster.position) <= profile.range,
      ).length + this.activeEnemies(teamId).filter(
        (enemy) => enemy.respawnRemaining <= 0 && distance(player.position, enemy.position) <= profile.range,
      ).length;
      if (shouldBotActivateSkill({
        phase: match.phase,
        skillReady: player.activeSkillCooldown <= 0,
        isBusy: busy,
        effectiveTargetCount,
        canRestoreSelf: profile.selfHeal > 0 && player.hp < player.maxHp,
        canRepairCore: profile.coreRepair > 0 && player.coreHp < player.maxCoreHp,
      })) {
        this.activateSkill(teamId);
      }
    }
  }

  private botGoal(teamId: TeamId): WorldPoint | null {
    const player = this.players[teamId];
    const match = this.director.getSnapshot();
    if (match.phase === MatchPhase.FinalCollapse) {
      this.botGatherCommitments[teamId] = null;
      const ownerId = this.asTeamId(this.finalCollapse?.centerObjectiveOwnerId ?? null);
      const challenger = this.teamIds
        .filter((candidateId) => candidateId !== ownerId && !this.players[candidateId].eliminated)
        .sort(
          (leftId, rightId) =>
            distance(this.players[leftId].position, CENTER) -
              distance(this.players[rightId].position, CENTER) ||
            leftId.localeCompare(rightId),
        )[0];
      player.botIntent = 'raid';
      if (challenger === teamId) {
        player.botIntentTargetId = 'center-objective';
        return CENTER;
      }
      const target = this.closestEnemy(teamId, player.position);
      player.botIntentTargetId = target?.id ?? 'center-objective';
      return target?.homePosition ?? CENTER;
    }
    if (match.phase === MatchPhase.Warning) {
      this.botGatherCommitments[teamId] = null;
      player.botIntent = 'defend';
      player.botIntentTargetId = `${teamId}-core`;
      return player.homePosition;
    }
    if (match.phase === MatchPhase.Assault) {
      this.botGatherCommitments[teamId] = null;
      const assaultIntent = chooseAssaultBotIntent({
        personality: this.brains[teamId].personality,
        ownCoreHp: player.coreHp,
        ownMaxCoreHp: player.maxCoreHp,
        carriedAmount: player.carried.material + player.carried.soul,
        carryCapacity: player.carried.capacity,
        enemies: this.activeEnemies(teamId).map((enemy) => ({
          id: enemy.id,
          coreHp: enemy.coreHp,
          maxCoreHp: enemy.maxCoreHp,
          eliminated: enemy.eliminated,
        })),
      });
      if (assaultIntent.action === 'defend') {
        player.botIntent = 'defend';
        player.botIntentTargetId = `${teamId}-core`;
        return player.homePosition;
      }
      const targetId = this.asTeamId(assaultIntent.targetId);
      const target = targetId === null ? null : this.players[targetId];
      player.botIntent = 'raid';
      player.botIntentTargetId = target?.id ?? null;
      return target?.homePosition ?? player.homePosition;
    }
    if (match.phase === MatchPhase.GrowthChoice) {
      this.botGatherCommitments[teamId] = null;
      player.botIntent = 'returnHome';
      player.botIntentTargetId = `${teamId}-core`;
      return player.homePosition;
    }

    const fill = player.carried.material + player.carried.soul;
    const commitment = this.botGatherCommitments[teamId];
    if (commitment !== null && commitment.untilSeconds > this.elapsedSeconds) {
      const target = this.resources.find((resource) =>
        resource.id === commitment.targetId && resource.remaining > 0
      );
      if (target !== undefined && fill < player.carried.capacity) {
        player.botIntent = 'collect';
        player.botIntentTargetId = target.id;
        return target.position;
      }
      this.botGatherCommitments[teamId] = null;
    }
    if (fill >= player.carried.capacity * 0.7) {
      player.botIntent = 'returnHome';
      player.botIntentTargetId = `${teamId}-core`;
      return player.homePosition;
    }
    const decision = this.brains[teamId].decide({
      carriedAmount: fill,
      carryCapacity: player.carried.capacity,
      healthRatio: player.hp / player.maxHp,
      distanceToHome: distance(player.position, player.homePosition),
      secondsUntilAssault: match.remainingSeconds,
      baseThreat: this.monsters.some((monster) => monster.targetTeamId === teamId) ? 0.9 : 0,
      visibleResources: this.resources.map((resource) => ({
        id: resource.id,
        kind: resource.rare ? 'rare' : 'normal',
        distance: distance(player.position, resource.position),
        value: resource.rare ? 55 : 35,
        enabled: resource.remaining > 0,
      })),
      visibleEnemies: this.activeEnemies(teamId).map((enemy) => ({
        id: enemy.id,
        distance: distance(player.position, enemy.position),
        carriedAmount: enemy.carried.material + enemy.carried.soul,
        healthRatio: enemy.hp / enemy.maxHp,
        eliminated: enemy.eliminated || enemy.respawnRemaining > 0,
      })),
    });
    player.botIntent = decision.action;
    player.botIntentTargetId = decision.targetId;
    if (decision.action === 'collect') {
      this.botGatherCommitments[teamId] = {
        targetId: decision.targetId,
        untilSeconds: this.elapsedSeconds + 1.5,
      };
    } else {
      this.botGatherCommitments[teamId] = null;
    }
    return this.resolveDecisionGoal(teamId, decision);
  }

  private resolveDecisionGoal(teamId: TeamId, decision: BotDecision): WorldPoint | null {
    if (decision.action === 'returnHome' || decision.action === 'defendBase') {
      return this.players[teamId].homePosition;
    }
    if (decision.action === 'raid') {
      const target = decision.targetId === undefined ? undefined : this.players[this.asTeamId(decision.targetId) ?? teamId];
      if (target !== undefined && target.id !== teamId && !target.eliminated) return target.position;
      return this.closestEnemy(teamId, this.players[teamId].position)?.position ?? null;
    }
    if (decision.action === 'collect') {
      return this.resources.find((resource) => resource.id === decision.targetId)?.position ?? null;
    }
    return direction({ x: 0, y: 0 }, this.players[teamId].homePosition).x < 0
      ? { x: -120, y: this.players[teamId].homePosition.y > 0 ? 35 : -35 }
      : { x: 120, y: this.players[teamId].homePosition.y > 0 ? 35 : -35 };
  }

  private activeEnemies(teamId: TeamId): MutablePlayer[] {
    return this.teamIds
      .filter((candidateId) => candidateId !== teamId && !this.players[candidateId].eliminated)
      .map((candidateId) => this.players[candidateId]);
  }

  private closestEnemy(teamId: TeamId, origin: WorldPoint): MutablePlayer | null {
    return this.activeEnemies(teamId)
      .sort((left, right) => distance(origin, left.position) - distance(origin, right.position) || left.id.localeCompare(right.id))[0] ?? null;
  }

  private updatePlayerAbilityTimers(dt: number): void {
    for (const player of Object.values(this.players)) {
      player.activeSkillCooldown = Math.max(0, player.activeSkillCooldown - dt);
      player.retreatCooldown = Math.max(0, player.retreatCooldown - dt);
      if (player.retreatChargeRemaining <= 0 || player.eliminated || player.respawnRemaining > 0) {
        continue;
      }
      player.retreatChargeRemaining = Math.max(0, player.retreatChargeRemaining - dt);
      if (player.retreatChargeRemaining > 0) continue;
      player.retreatDestination = { ...player.homePosition };
      this.startAction(player, 'retreat', Number.POSITIVE_INFINITY);
    }
  }

  private movePlayers(dt: number): void {
    for (const player of Object.values(this.players)) {
      if (player.eliminated || player.respawnRemaining > 0) continue;
      if (player.retreatChargeRemaining > 0) {
        player.previousPosition = { ...player.position };
        continue;
      }
      const previousPosition = player.position;
      if (player.retreatDestination !== null) {
        player.position = moveTowards(player.position, player.retreatDestination, RETREAT_TRAVEL_SPEED * dt);
        if (distance(player.position, player.retreatDestination) <= 0.001) {
          player.position = { ...player.retreatDestination };
          player.retreatDestination = null;
          player.actionState = 'idle';
          player.actionStartedAt = this.elapsedSeconds;
          player.actionStateUntil = this.elapsedSeconds;
          this.emit({
            code: 'RETREAT_COMPLETE',
            message: `${player.displayName}撤回安全点`,
            teamId: player.id,
            sourceId: player.id,
            targetId: `${player.id}-core`,
            sourcePosition: { ...previousPosition },
            targetPosition: { ...player.position },
          });
        }
      } else {
        player.position = {
          x: clamp(player.position.x + player.moveInput.x * MOVE_SPEED * dt, MAP_BOUNDS.minX, MAP_BOUNDS.maxX),
          y: clamp(player.position.y + player.moveInput.y * MOVE_SPEED * dt, MAP_BOUNDS.minY, MAP_BOUNDS.maxY),
        };
      }
      player.previousPosition = { ...previousPosition };
      if (!(
        this.botTeams.has(player.id)
        && shouldLockCombatFacing(player.actionState, this.elapsedSeconds, player.actionStateUntil)
      )) {
        player.facing = deriveFacing(previousPosition, player.position, player.facing);
      }
      if (this.elapsedSeconds >= player.actionStateUntil) {
        const locomotion = resolveLocomotionAction(previousPosition, player.position);
        if (locomotion !== player.actionState) {
          player.actionState = locomotion;
          player.actionStartedAt = this.elapsedSeconds;
        }
      }
    }
  }

  private updateResources(dt: number): void {
    const canRespawn = this.finalCollapse === null;
    for (const resource of this.resources) {
      if (
        resource.sourceKind === 'defeat-drop'
        && resource.expiresAt !== null
        && defeatDropPhase(resource, this.elapsedSeconds) === 'expired'
      ) {
        resource.remaining = 0;
        this.emit({
          code: 'RESOURCE_EXPIRED',
          message: '无人拾取的掉落已消散',
          value: resource.maxAmount,
          resourceType: resource.type,
          sourceId: resource.id,
          targetId: resource.id,
          sourcePosition: { ...resource.position },
          targetPosition: { ...resource.position },
        });
        continue;
      }
      if (resource.remaining <= 0) {
        if (resource.respawns && canRespawn) {
          resource.respawnRemaining = Math.max(0, resource.respawnRemaining - dt);
          if (resource.respawnRemaining === 0) resource.remaining = resource.maxAmount;
        }
        continue;
      }
      const contenders = Object.values(this.players).filter(
        (player) =>
          !player.eliminated &&
          player.respawnRemaining <= 0 &&
          (
            resource.sourceKind === 'world'
            || (
              resource.expiresAt !== null
              && canCollectDefeatDrop(resource, player.id, this.elapsedSeconds)
            )
          ) &&
          distance(player.position, resource.position) <= COLLECTION_RADIUS,
      );
      const rate = resource.rare ? 10 : 22;
      const baseClaims = contenders.map((player) => ({
          id: player.id,
          requested: rate
            * player.growth.gatherMultiplier
            * dt,
          remainingCapacity: Math.max(
            0,
            player.carried.capacity - player.carried.material - player.carried.soul,
          ),
        }));
      const claims = baseClaims.map((claim) => ({
        ...claim,
        requested: claim.requested * (
          resource.sourceKind === 'world' && resource.type === 'material'
            ? this.catchupStates[claim.id as TeamId].gatherMultiplier
            : 1
        ),
      }));
      const allocations = allocateContestedResource(resource.remaining, claims);
      const baseAllocations = allocateContestedResource(resource.remaining, baseClaims);
      let collectedTotal = 0;
      for (const player of contenders) {
        const result = collectResource(player.carried, resource.type, allocations[player.id] ?? 0);
        if (result.collected <= 0) continue;
        player.carried = result.inventory;
        if (resource.sourceKind === 'world' && resource.type === 'material') {
          const bonus = Math.max(
            0,
            Math.min(
              result.collected,
              (allocations[player.id] ?? 0) - (baseAllocations[player.id] ?? 0),
            ),
          );
          if (bonus > 1e-9) {
            this.playtestTelemetry = recordPlaytestCatchupBonusMaterial(
              this.playtestTelemetry,
              player.id,
              bonus,
            );
          }
        }
        if (resource.sourceKind === 'defeat-drop') {
          resource.lastCollectorTeamId = player.id;
          if (!resource.pickupAnnounced) {
            resource.pickupAnnounced = true;
            this.emit({
              code: 'RESOURCE_PICKED_UP',
              message: `${player.displayName}正在拾取掉落`,
              teamId: player.id,
              value: result.collected,
              resourceType: resource.type,
              sourceId: resource.id,
              targetId: player.id,
              sourcePosition: { ...resource.position },
              targetPosition: { ...player.position },
            });
          }
        }
        collectedTotal += result.collected;
        this.emit({
          code: 'COLLECT',
          message: `${player.displayName}自动采集`,
          teamId: player.id,
          value: result.collected,
          resourceType: resource.type,
          sourceId: resource.id,
          targetId: player.id,
          sourcePosition: { ...resource.position },
          targetPosition: { ...player.position },
        });
      }
      resource.remaining = Math.max(0, resource.remaining - collectedTotal);
      if (resource.remaining <= 0 && resource.respawns) resource.respawnRemaining = 12;
    }
    for (let index = this.resources.length - 1; index >= 0; index -= 1) {
      const resource = this.resources[index];
      if (!resource.respawns && resource.remaining <= 0) this.resources.splice(index, 1);
    }
  }

  private updateDeposits(): void {
    for (const player of Object.values(this.players)) {
      if (player.eliminated || player.respawnRemaining > 0) continue;
      if (distance(player.position, player.homePosition) > DEPOSIT_RADIUS) continue;
      for (const type of ['material', 'soul'] as const) {
        const result = depositResource(player.carried, player.stored, type, player.carried[type]);
        player.carried = result.carried;
        player.stored = result.stored;
        player.totalDeposited += result.deposited;
        if (result.deposited > 0) {
          const previousStage = player.resourceContribution.formStage;
          const previousMaximumHp = player.maxHp;
          player.resourceContribution = recordResourceDeposit(
            player.resourceContribution,
            type,
            result.deposited,
          );
          player.maxHp = this.maximumPlayerHp(player);
          player.hp = Math.min(
            player.maxHp,
            player.hp + Math.max(0, player.maxHp - previousMaximumHp),
          );
          this.emit({
            code: 'DEPOSIT',
            message: `${player.displayName}回城自动投放`,
            teamId: player.id,
            value: result.deposited,
            resourceType: type,
            sourceId: player.id,
            targetId: `${player.id}-core`,
            sourcePosition: { ...player.position },
            targetPosition: { ...player.homePosition },
          });
          if (player.resourceContribution.formStage > previousStage) {
            this.emit({
              code: 'FORM_STAGE_UP',
              message: `${player.displayName}完成资源蜕变`,
              teamId: player.id,
              value: player.resourceContribution.formStage,
              sourceId: `${player.id}-core`,
              targetId: player.id,
              sourcePosition: { ...player.homePosition },
              targetPosition: { ...player.position },
            });
          }
        }
      }
    }
  }

  private updateBuildings(dt: number): void {
    const match = this.director.getSnapshot();
    for (const teamId of this.teamIds) {
      const player = this.players[teamId];
      const automaticLevelCap = automaticBuildingLevelCap(match.waveNumber, player.growth.baseTier);
      for (const building of this.buildings.filter((candidate) => candidate.teamId === teamId)) {
        if (building.state.phase !== 'complete' || building.state.level >= automaticLevelCap) continue;
        const upgradeLevel = building.state.level + 1;
        building.state = beginUpgrade(
          building.state,
          {
            material: Math.ceil(building.state.cost.material * (1 + upgradeLevel * 0.35)),
            soul: Math.ceil(Math.max(4, building.state.cost.soul) * (1 + upgradeLevel * 0.25)),
          },
          building.state.buildSeconds * 1.25,
        );
      }
      const teamBuildings = this.buildings.filter((building) => building.teamId === teamId);
      const activeStates = selectActiveBuildSites(
        sortBuildSitesByPriority(
          teamBuildings.map((building) => building.state),
          player.buildPriority,
        ),
        player.buildCommitment.remainingSeconds > 0 ? 1 : player.growth.buildSlots,
      );
      const activeBuildings = activeStates
        .map((state) => teamBuildings.find((building) => building.state.id === state.id))
        .filter((building): building is MutableBuilding => building !== undefined);

      for (const active of activeBuildings) {
        if (active.state.phase === 'funding' || active.state.phase === 'upgrading') {
          let warehouse: CarriedInventory = { ...player.stored, capacity: Number.MAX_SAFE_INTEGER };
          for (const resource of ['material', 'soul'] as const) {
            const result = applyBuildDeposit(
              active.state,
              warehouse,
              resource,
              24 * player.growth.buildTransferMultiplier * dt,
            );
            active.state = result.site;
            warehouse = result.carried;
            if (result.transferred > 0) {
              this.emit({
                code: 'BUILD_FUNDED',
                message: `${player.displayName}的建设点自动吸收资源`,
                teamId,
                value: result.transferred,
                resourceType: resource,
                sourceId: `${teamId}-core`,
                targetId: active.state.id,
                sourcePosition: { ...player.homePosition },
                targetPosition: { ...active.position },
              });
            }
          }
          player.stored = { material: warehouse.material, soul: warehouse.soul };
        }
        active.state = advanceBuild(active.state, dt);
        if (active.state.level > active.previousLevel) {
          active.previousLevel = active.state.level;
          active.maxHp = buildingMaximumHp(active.state.buildingType, active.state.level);
          active.hp = active.maxHp;
          this.emit({
            code: 'BUILD_COMPLETE',
            message: `${player.displayName}的${active.state.buildingType}建成`,
            teamId,
            value: active.state.level,
            sourceId: active.state.id,
            targetId: active.state.id,
            sourcePosition: { ...active.position },
            targetPosition: { ...active.position },
          });
        }
      }
    }
  }

  private updateRespawns(dt: number): void {
    for (const player of Object.values(this.players)) {
      if (player.respawnRemaining <= 0 || player.eliminated) continue;
      if (player.actionState === 'defeat' && this.elapsedSeconds >= player.actionStateUntil) {
        this.startAction(player, 'respawn', Number.POSITIVE_INFINITY);
      }
      player.respawnRemaining = Math.max(0, player.respawnRemaining - dt);
      if (player.respawnRemaining === 0) {
        player.position = { ...player.homePosition };
        player.previousPosition = { ...player.homePosition };
        player.hp = player.maxHp;
        player.actionState = 'idle';
        player.actionStartedAt = this.elapsedSeconds;
        player.actionStateUntil = this.elapsedSeconds;
        this.assignRecoveryObjective(player);
      }
    }
  }

  private assignRecoveryObjective(player: MutablePlayer): void {
    const objective = planRecoveryObjective({
      teamId: player.id,
      homePosition: player.homePosition,
      resources: this.resources,
      buildings: this.buildings.map((building) => ({
        id: building.state.id,
        teamId: building.teamId,
        position: building.position,
        phase: building.state.phase,
      })),
    });
    player.recoveryObjective = objective;
    if (objective === null) return;
    this.emit({
      code: 'RECOVERY_OBJECTIVE_ASSIGNED',
      message: `${player.displayName}发现复苏目标`,
      teamId: player.id,
      targetId: objective.targetId,
      sourcePosition: { ...player.homePosition },
      targetPosition: { ...objective.position },
    });
  }

  private updateRecoveryObjectives(): void {
    for (const teamId of this.teamIds) {
      const player = this.players[teamId];
      const objective = player.recoveryObjective;
      if (objective === null || player.eliminated || player.respawnRemaining > 0) continue;
      const stillExists = objective.kind === 'repair-line'
        ? this.buildings.some((building) =>
          building.state.id === objective.targetId && building.state.phase !== 'complete'
        )
        : this.resources.some((resource) =>
          resource.id === objective.targetId && resource.remaining > 0
        );
      if (!stillExists) {
        player.recoveryObjective = null;
        this.assignRecoveryObjective(player);
        continue;
      }
      const reachRadius = objective.kind === 'repair-line' ? 62 : 50;
      if (distance(player.position, objective.position) > reachRadius) continue;
      player.recoveryObjective = null;
      this.emit({
        code: 'RECOVERY_OBJECTIVE_REACHED',
        message: `${player.displayName}已重接行动链`,
        teamId,
        targetId: objective.targetId,
        sourcePosition: { ...player.position },
        targetPosition: { ...objective.position },
      });
    }
  }

  private updateMonsters(dt: number): void {
    for (const monster of this.monsters) {
      if (monster.hp <= 0) continue;
      if (monster.retreatTarget !== null) {
        this.updateRetreatingMonster(monster, dt);
        continue;
      }
      const brain = MONSTER_BRAINS[monster.archetype];
      monster.thinkCooldown = Math.max(0, monster.thinkCooldown - dt);
      if (monster.thinkCooldown <= 0) {
        const selected = this.selectMonsterTarget(monster);
        if (selected !== null) {
          monster.targetTeamId = selected.teamId;
          monster.targetKind = selected.kind;
          monster.targetId = selected.id;
        }
        const currentTarget = this.resolveMonsterTarget(monster);
        const relevanceDistance = currentTarget === null
          ? 999
          : distance(monster.position, currentTarget.position);
        monster.thinkCooldown = brain.recommendedThinkInterval(relevanceDistance);
      }
      const target = this.resolveMonsterTarget(monster) ?? this.selectMonsterTarget(monster);
      if (target === null) continue;
      monster.targetTeamId = target.teamId;
      monster.targetKind = target.kind;
      monster.targetId = target.id;
      const range = monsterAttackRange(monster.archetype);
      const currentDistance = distance(monster.position, target.position);
      const previousPosition = monster.position;
      const intent = brain.movementIntent(currentDistance, range);
      if (intent.mode !== 'hold') {
        const speed = monsterMoveSpeed(monster.archetype);
        const forward = intent.mode === 'retreat'
          ? direction(target.position, monster.position)
          : direction(monster.position, target.position);
        const flankSign = monsterNumericId(monster.id) % 2 === 0 ? 1 : -1;
        const movement = normalize({
          x: forward.x - forward.y * intent.lateralWeight * flankSign,
          y: forward.y + forward.x * intent.lateralWeight * flankSign,
        });
        monster.position = {
          x: monster.position.x + movement.x * speed * dt,
          y: monster.position.y + movement.y * speed * dt,
        };
      } else {
        monster.attackCooldown -= dt;
        if (monster.attackCooldown <= 0) {
          this.applyMonsterAttack(monster, target);
          const isBossQuake = monster.archetype === 'boss' && monster.attackSequence % 3 === 0;
          this.startAction(
            monster,
            isBossQuake ? 'quake' : 'attack',
            isBossQuake
              ? 1.2
              : monster.archetype === 'siege' || monster.archetype === 'elite' || monster.archetype === 'boss'
                ? 0.8
                : 0.6,
          );
          monster.attackSequence += 1;
          monster.attackCooldown = monster.archetype === 'boss' ? 1.4 : 1;
        }
      }
      monster.previousPosition = { ...previousPosition };
      monster.facing = deriveFacing(previousPosition, monster.position, monster.facing);
      if (this.elapsedSeconds >= monster.actionStateUntil) {
        const locomotion = resolveLocomotionAction(previousPosition, monster.position);
        if (locomotion !== monster.actionState) {
          monster.actionState = locomotion;
          monster.actionStartedAt = this.elapsedSeconds;
        }
      }
    }
    this.removeExpiredMonsters();
    this.resolveDestroyedCores();
  }

  private selectMonsterTarget(monster: MutableMonster): MonsterRuntimeTarget | null {
    const candidates = new Map<string, MonsterRuntimeTarget>();
    for (const teamId of this.teamIds) {
      const player = this.players[teamId];
      if (player.eliminated) continue;
      const heroDistance = distance(monster.position, player.position);
      if (player.respawnRemaining <= 0 && heroDistance <= 180) {
        candidates.set(player.id, {
          id: player.id,
          kind: 'hero',
          position: player.position,
          teamId,
          player,
        });
        if (
          player.growth.armyCap > 2 ||
          this.buildingEffectsFor(teamId).squadVisualMembers > 0
        ) {
          candidates.set(`${teamId}-squad`, {
            id: `${teamId}-squad`,
            kind: 'squad',
            position: player.position,
            teamId,
            player,
          });
        }
      }
      if (teamId !== monster.targetTeamId) continue;
      for (const building of this.buildings) {
        if (
          building.teamId !== teamId ||
          building.state.phase !== 'complete' ||
          building.hp <= 0
        ) continue;
        candidates.set(building.state.id, {
          id: building.state.id,
          kind: building.state.buildingType === 'territoryMarker'
            ? 'wall'
            : building.state.buildingType === 'tower'
              ? 'tower'
              : 'squad',
          position: building.position,
          teamId,
          building,
        });
      }
      candidates.set(`${teamId}-core`, {
        id: `${teamId}-core`,
        kind: 'core',
        position: player.homePosition,
        teamId,
        player,
      });
    }
    const targetOptions: Array<{
      readonly id: string;
      readonly kind: MonsterTargetKind;
      readonly distance: number;
      readonly eliminated: boolean;
    }> = [];
    candidates.forEach((candidate) => {
      targetOptions.push({
        id: candidate.id,
        kind: candidate.kind,
        distance: distance(monster.position, candidate.position),
        eliminated: false,
      });
    });
    const selected = MONSTER_BRAINS[monster.archetype].selectTarget(targetOptions);
    return selected === null ? null : candidates.get(selected.id) ?? null;
  }

  private updateRetreatingMonster(monster: MutableMonster, dt: number): void {
    const previousPosition = monster.position;
    const movement = direction(monster.position, monster.retreatTarget as WorldPoint);
    monster.position = {
      x: monster.position.x + movement.x * 360 * dt,
      y: monster.position.y + movement.y * 360 * dt,
    };
    monster.previousPosition = { ...previousPosition };
    monster.facing = deriveFacing(previousPosition, monster.position, monster.facing);
    if (monster.actionState !== 'hurt' || this.elapsedSeconds >= monster.actionStateUntil) {
      if (monster.actionState !== 'retreat') monster.actionStartedAt = this.elapsedSeconds;
      monster.actionState = 'retreat';
      monster.actionStateUntil = monster.removalAt ?? this.elapsedSeconds;
    }
  }

  private resolveMonsterTarget(monster: MutableMonster): MonsterRuntimeTarget | null {
    const playerTeamId = this.asTeamId(monster.targetId);
    if (playerTeamId !== null) {
      const player = this.players[playerTeamId];
      return player.eliminated || player.respawnRemaining > 0
        ? null
        : {
            id: player.id,
            kind: 'hero',
            position: player.position,
            teamId: playerTeamId,
            player,
          };
    }
    if (monster.targetId.endsWith('-squad')) {
      const teamId = this.asTeamId(monster.targetId.slice(0, -'-squad'.length));
      if (teamId !== null) {
        const player = this.players[teamId];
        if (!player.eliminated && player.respawnRemaining <= 0) {
          return {
            id: monster.targetId,
            kind: 'squad',
            position: player.position,
            teamId,
            player,
          };
        }
      }
    }
    if (monster.targetId.endsWith('-core')) {
      const teamId = this.asTeamId(monster.targetId.slice(0, -'-core'.length));
      if (teamId !== null && !this.players[teamId].eliminated) {
        return {
          id: monster.targetId,
          kind: 'core',
          position: this.players[teamId].homePosition,
          teamId,
          player: this.players[teamId],
        };
      }
    }
    const building = this.buildings.find(
      (candidate) =>
        candidate.state.id === monster.targetId &&
        candidate.state.phase === 'complete' &&
        candidate.hp > 0,
    );
    return building === undefined
      ? null
      : {
          id: building.state.id,
          kind: monster.targetKind,
          position: building.position,
          teamId: building.teamId,
          building,
        };
  }

  private applyMonsterAttack(monster: MutableMonster, target: MonsterRuntimeTarget): void {
    const damage = monsterAttackDamage(monster.archetype);
    if (target.kind === 'core' && target.player !== undefined) {
      const protectionMultiplier = this.finalCollapse !== null
        ? 1
        : canDamageCore(this.director.getSnapshot().waveNumber) ? 0.08 : 0;
      const receivedDamage = applyGrowthDamageReduction(
        damage * protectionMultiplier,
        this.coreDamageReductionFor(target.teamId),
      );
      this.damageCore(
        target.player,
        receivedDamage,
        monster.id,
        monster.position,
        monsterCoreDamageText(monster.archetype),
      );
      return;
    }
    if (target.building !== undefined) {
      target.building.hp = Math.max(0, target.building.hp - damage);
      if (target.building.hp <= 0) this.destroyBuilding(target.building);
      return;
    }
    if (target.player !== undefined) {
      const receivedDamage = applyGrowthDamageReduction(
        damage,
        target.player.growth.damageReduction,
      );
      this.interruptRetreatCharge(target.player);
      target.player.hp = Math.max(0, target.player.hp - receivedDamage);
      if (target.player.hp <= 0) this.defeatPlayer(target.player);
      else this.startHurt(target.player, 0.2);
    }
  }

  private destroyBuilding(building: MutableBuilding): void {
    const config = BUILD_CONFIGS.find(
      (candidate) => candidate.buildingType === building.state.buildingType,
    );
    if (config === undefined) throw new Error(`missing build config for ${building.state.buildingType}`);
    this.emit({
      code: 'BUILD_DESTROYED',
      message: `${building.state.id}被妖潮摧毁并进入自动重建`,
      teamId: building.teamId,
      sourceId: building.state.id,
      targetId: building.state.id,
      sourcePosition: { ...building.position },
      targetPosition: { ...building.position },
    });
    building.state = createBuildSite({
      id: building.state.id,
      buildingType: building.state.buildingType,
      cost: { material: config.material, soul: config.soul },
      buildSeconds: config.seconds,
    });
    building.previousLevel = 0;
    building.hp = 0;
    building.maxHp = buildingMaximumHp(building.state.buildingType, 1);
  }

  private updateAutomaticCombat(dt: number): void {
    for (const player of Object.values(this.players)) {
      if (player.eliminated || player.respawnRemaining > 0) {
        player.combatTargetId = null;
        continue;
      }
      player.attackCooldown = Math.max(0, player.attackCooldown - dt);
      if (
        player.retreatChargeRemaining > 0 ||
        player.retreatDestination !== null ||
        (player.actionState === 'skill' && this.elapsedSeconds < player.actionStateUntil)
      ) {
        player.combatTargetId = null;
        continue;
      }
      const nextWeaponAttackSequence = player.weaponAttackSequence + 1;
      const empoweredWeaponHit = isEmpoweredWeaponHit(
        nextWeaponAttackSequence,
        player.growth.weaponTier,
      );
      const weaponProfile = divineWeaponProfile(player.growth.weaponTier);
      const attackTargets = selectCleaveTargets(
        player.position,
        this.monsters.map((monster) => ({ ...monster, active: monster.hp > 0 })),
        105 * player.growth.attackRangeMultiplier,
        player.growth.cleaveTargets + (empoweredWeaponHit ? weaponProfile.cleaveBonus : 0),
      );
      if (attackTargets.length > 0) {
        const primary = attackTargets[0];
        player.combatTargetId = primary?.id ?? null;
        if (primary !== undefined) {
          player.facing = deriveFacing(player.position, primary.position, player.facing);
        }
        if (player.attackCooldown <= 0) {
          for (const target of attackTargets) {
            const monster = this.monsters.find((candidate) => candidate.id === target.id);
            if (monster === undefined) continue;
            monster.hp = Math.max(
              0,
              monster.hp - 12 * player.growth.damageMultiplier
                * heroFormStats(player.resourceContribution.formStage).damageMultiplier,
            );
            if (monster.hp > 0) this.startHurt(monster, 0.2);
          }
          if (primary !== undefined && player.growth.shockwaveRadius > 0) {
            for (const monster of this.monsters) {
              if (
                monster.hp <= 0 ||
                attackTargets.some((target) => target.id === monster.id) ||
                distance(primary.position, monster.position) > player.growth.shockwaveRadius
              ) continue;
              monster.hp = Math.max(0, monster.hp - 6 * player.growth.damageMultiplier);
              if (monster.hp > 0) this.startHurt(monster, 0.2);
            }
          }
          player.attackCooldown = 0.9;
          player.weaponAttackSequence = nextWeaponAttackSequence;
          if (empoweredWeaponHit) player.weaponEmpoweredUntil = this.elapsedSeconds + 0.36;
          this.startAction(player, 'attack', 0.6);
        }
        continue;
      }

      const enemy = this.closestEnemy(player.id, player.position);
      if (
        enemy !== null &&
        !enemy.eliminated &&
        enemy.respawnRemaining <= 0 &&
        distance(player.position, enemy.position) <= 82
      ) {
        player.combatTargetId = enemy.id;
        player.facing = deriveFacing(player.position, enemy.position, player.facing);
        if (player.attackCooldown <= 0) {
          const receivedDamage = applyGrowthDamageReduction(
            10 * player.growth.damageMultiplier
              * heroFormStats(player.resourceContribution.formStage).damageMultiplier,
            enemy.growth.damageReduction,
          );
          this.interruptRetreatCharge(enemy);
          enemy.hp = Math.max(0, enemy.hp - receivedDamage);
          player.attackCooldown = 0.9;
          player.weaponAttackSequence = nextWeaponAttackSequence;
          if (empoweredWeaponHit) player.weaponEmpoweredUntil = this.elapsedSeconds + 0.36;
          this.startAction(player, 'attack', 0.6);
          if (enemy.hp <= 0) this.defeatPlayer(enemy, player.id);
          else this.startHurt(enemy, 0.2);
        }
        continue;
      }
      player.combatTargetId = null;
    }

    for (const player of Object.values(this.players)) {
      const buildingEffects = this.buildingEffectsFor(player.id);
      const squadDamagePerSecond =
        player.growth.squadDamagePerSecond + buildingEffects.squadDamagePerSecond;
      if (player.eliminated || player.respawnRemaining > 0 || squadDamagePerSecond <= 0) {
        continue;
      }
      const target = selectCleaveTargets(
        player.position,
        this.monsters.map((monster) => ({ ...monster, active: monster.hp > 0 })),
        140,
        1,
      )[0];
      if (target === undefined) continue;
      const monster = this.monsters.find((candidate) => candidate.id === target.id);
      if (monster === undefined) continue;
      monster.hp = Math.max(
        0,
        monster.hp - calculateSquadDamage(
          squadDamagePerSecond,
          player.growth.squadEliteMultiplier,
          monster.archetype,
          dt,
        ),
      );
      if (monster.hp > 0) this.startHurt(monster, 0.2);
    }

    for (const building of this.buildings) {
      if (
        building.state.buildingType !== 'tower' ||
        building.state.level <= 0 ||
        building.hp <= 0
      ) continue;
      const target = [...this.monsters]
        .filter((monster) => monster.hp > 0 && distance(building.position, monster.position) <= 190)
        .sort((left, right) => distance(building.position, left.position) - distance(building.position, right.position))[0];
      if (target !== undefined) {
        target.hp = Math.max(0, target.hp - 8 * building.state.level * dt);
        if (target.hp > 0) this.startHurt(target, 0.2);
      }
    }
    this.stageDefeatedMonsters();
    this.removeExpiredMonsters();
  }

  private defeatPlayer(player: MutablePlayer, defeatedBy: TeamId | null = null): void {
    const result = dropOnDefeat(player.carried, player.growth.defeatDropRate);
    player.carried = result.carried;
    player.stored = {
      material: player.stored.material + result.recovered.material,
      soul: player.stored.soul + result.recovered.soul,
    };
    player.respawnRemaining = 4;
    player.recoveryObjective = null;
    player.buildCommitment = createBuildCommitmentState(player.buildCommitment.defaultPriority);
    player.buildPriority = player.buildCommitment.defaultPriority;
    player.moveInput = { x: 0, y: 0 };
    player.combatTargetId = null;
    player.weaponAttackSequence = 0;
    player.weaponEmpoweredUntil = 0;
    player.retreatChargeRemaining = 0;
    player.retreatDestination = null;
    this.startAction(player, 'defeat', 0.8);
    for (const [index, resourceType] of (['material', 'soul'] as const).entries()) {
      const amount = result.dropped[resourceType];
      if (amount <= 0) continue;
      const id = `drop-${++this.dropSerial}-${resourceType}`;
      const position = { x: player.position.x + (index === 0 ? -10 : 10), y: player.position.y };
      const lifecycle = createDefeatDropLifecycle(this.elapsedSeconds, player.id, defeatedBy);
      this.resources.push({
        id,
        type: resourceType,
        rare: resourceType === 'soul',
        position,
        remaining: amount,
        maxAmount: amount,
        respawnRemaining: 0,
        respawns: false,
        sourceKind: 'defeat-drop',
        ...lifecycle,
        lastCollectorTeamId: null,
        pickupAnnounced: false,
      });
      this.emit({
        code: 'RESOURCE_DROPPED',
        message: `${player.displayName}掉落可争夺资源`,
        teamId: player.id,
        value: amount,
        resourceType,
        sourceId: player.id,
        targetId: id,
        sourcePosition: { ...player.position },
        targetPosition: position,
      });
    }
    const droppedTotal = result.dropped.material + result.dropped.soul;
    const recoveredTotal = result.recovered.material + result.recovered.soul;
    this.emit({
      code: 'PLAYER_DEFEATED',
      message: `${player.displayName}被击倒 · 掉落${droppedTotal} · 保住${recoveredTotal}`,
      teamId: player.id,
      value: droppedTotal,
      sourceId: player.id,
      targetId: defeatedBy ?? player.id,
      sourcePosition: { ...player.position },
      targetPosition: defeatedBy === null
        ? { ...player.homePosition }
        : { ...this.players[defeatedBy].position },
    });
  }

  private updateCoreRepair(dt: number): void {
    for (const teamId of this.teamIds) {
      const player = this.players[teamId];
      if (player.eliminated || this.finalCollapse !== null) continue;
      const underAttack = this.monsters.some(
        (monster) =>
          monster.hp > 0 &&
          monster.targetTeamId === teamId &&
          distance(monster.position, player.homePosition) <= player.growth.territoryRadius,
      );
      player.coreHp = repairCore(
        player.coreHp,
        player.maxCoreHp,
        player.growth.coreRepairPerSecond,
        dt,
        underAttack,
      );
    }
  }

  private buildingEffectsFor(teamId: TeamId): ReturnType<typeof deriveBuildingEffects> {
    return deriveBuildingEffects(
      this.buildings
        .filter((building) => building.teamId === teamId && building.hp > 0)
        .map((building) => building.state),
    );
  }

  private coreDamageReductionFor(teamId: TeamId): number {
    const growthReduction = this.players[teamId].growth.coreDamageReduction;
    const buildingReduction = this.buildingEffectsFor(teamId).coreDamageReduction;
    return Math.min(0.65, 1 - (1 - growthReduction) * (1 - buildingReduction));
  }

  private updateFinalCollapse(dt: number): void {
    if (this.finalCollapse === null) return;
    const previousOwnerId = this.finalCollapse.centerObjectiveOwnerId;
    const centerOccupants = this.teamIds.filter((teamId) => {
      const player = this.players[teamId];
      return !player.eliminated && player.respawnRemaining <= 0 && distance(player.position, CENTER) <= 58;
    });
    this.finalCollapse = advanceCenterCapture(this.finalCollapse, centerOccupants, dt);
    if (this.finalCollapse.centerObjectiveOwnerId !== previousOwnerId) {
      const ownerId = this.asTeamId(this.finalCollapse.centerObjectiveOwnerId);
      if (ownerId !== null) {
        this.emit({ code: 'CENTER_CLAIMED', message: `${this.players[ownerId].displayName}占领山海界心`, teamId: ownerId });
      }
    }
    for (const teamId of this.teamIds) {
      const player = this.players[teamId];
      if (player.eliminated || player.respawnRemaining > 0) continue;
      const enemy = this.activeEnemies(teamId)
        .filter((candidate) => distance(player.position, candidate.homePosition) <= 78)
        .sort((left, right) => distance(player.position, left.homePosition) - distance(player.position, right.homePosition) || left.id.localeCompare(right.id))[0];
      if (enemy === undefined) continue;
      const multiplier = getBuildingDamageMultiplier(this.finalCollapse, teamId)
        * getFinalPressureMultiplier(this.director.getSnapshot().remainingSeconds);
      const baseDamage = 21;
      const receivedDamage = applyGrowthDamageReduction(
        baseDamage * multiplier * dt,
        this.coreDamageReductionFor(enemy.id),
      );
      this.damageCore(
        enemy,
        receivedDamage,
        player.id,
        player.position,
        `${player.displayName}突袭`,
      );
      if (enemy.coreHp <= 0) {
        this.destroyCore(enemy);
        if (this.winnerId !== null) return;
      }
    }
  }

  private resolveDestroyedCores(): void {
    for (const player of Object.values(this.players)) {
      if (!player.eliminated && player.coreHp <= 0) this.destroyCore(player);
    }
  }

  private damageCore(
    target: MutablePlayer,
    damage: number,
    sourceId: string,
    sourcePosition: WorldPoint,
    sourceText: string,
  ): void {
    if (!Number.isFinite(damage) || damage <= 0 || target.coreHp <= 0) return;
    const previousRatio = target.coreHp / target.maxCoreHp;
    target.coreHp = Math.max(0, target.coreHp - damage);
    const nextRatio = target.coreHp / target.maxCoreHp;
    for (const band of [75, 50, 25] as const) {
      const threshold = band / 100;
      if (
        previousRatio > threshold
        && nextRatio <= threshold
        && !target.coreDamageBands.has(band)
      ) {
        target.coreDamageBands.add(band);
        this.emit({
          code: 'CORE_DAMAGED',
          message: sourceText,
          teamId: target.id,
          value: band,
          sourceId,
          targetId: `${target.id}-core`,
          sourcePosition: { ...sourcePosition },
          targetPosition: { ...target.homePosition },
        });
      }
    }
  }

  private destroyCore(player: MutablePlayer): void {
    player.eliminated = true;
    player.moveInput = { x: 0, y: 0 };
    this.emit({ code: 'CORE_DESTROYED', message: `${player.displayName}的界心被摧毁`, teamId: player.id });
    if (this.finalCollapse === null) {
      this.finalCollapse = createFinalCollapse(this.teamIds.filter((id) => !this.players[id].eliminated));
    } else {
      this.finalCollapse = removeDestroyedCore(this.finalCollapse, player.id);
    }
    const winner = resolveFinalWinner(this.finalCollapse);
    if (winner !== null) {
      const winningTeam = this.asTeamId(winner);
      if (winningTeam === null) throw new Error(`unknown winner id ${winner}`);
      this.winnerId = winningTeam;
      this.director.finish();
      this.emit({
        code: 'MATCH_FINISHED',
        message: `${this.players[winningTeam].displayName}成为最后一城`,
        teamId: winningTeam,
      });
    }
  }

  private handlePhaseTransition(before: MatchSnapshot, after: MatchSnapshot): void {
    if (before.phase === MatchPhase.Assault && after.phase === MatchPhase.GrowthChoice) {
      this.stageSurvivingMonsterRetreats(before.threatLevel);
      this.prepareGrowthChoices(after.waveNumber);
      return;
    }
    if (after.phase === MatchPhase.Warning) {
      this.emit({ code: 'WAVE_WARNING', message: `威胁${after.threatLevel}即将从边界来袭` });
      return;
    }
    if (after.phase === MatchPhase.Assault) {
      this.spawnWave(after.threatLevel);
      return;
    }
    if (before.phase === MatchPhase.GrowthChoice) {
      for (const teamId of this.teamIds) {
        const timeoutChoice = selectGrowthTimeoutChoice(this.pendingGrowthChoices[teamId]);
        if (timeoutChoice !== null) this.chooseGrowth(teamId, timeoutChoice.route, 'timeout');
      }
    }
    if (after.phase === MatchPhase.FinalCollapse) {
      this.finalCollapse = createFinalCollapse(this.teamIds.filter((teamId) => !this.players[teamId].eliminated));
      this.monsters = this.monsters.filter((monster) => monster.archetype === 'boss');
    }
  }

  private prepareGrowthChoices(waveNumber: number): void {
    for (const [teamIndex, teamId] of this.teamIds.entries()) {
      const seed = this.seed + waveNumber - 1 + teamIndex * 1000;
      const forcedRoute = this.forcedGrowthRoutes[teamId];
      const naturalChoices = rollUpgradeChoices(seed, this.players[teamId].growth);
      const offeredChoices = forcedRoute === undefined
        ? naturalChoices
        : ensureGrowthRouteOffered(this.players[teamId].growth, naturalChoices, forcedRoute);
      this.pendingGrowthChoices[teamId] = orderGrowthChoicesForPresentation(
        offeredChoices,
        this.seed + waveNumber * 31 + teamIndex,
      );
      this.growthChoiceStartedAt[teamId] = this.elapsedSeconds;
      if (forcedRoute !== undefined) {
        const fixedChoice = this.pendingGrowthChoices[teamId]
          .find((choice) => choice.route === forcedRoute);
        if (fixedChoice !== undefined) this.chooseGrowth(teamId, fixedChoice.route, 'bot');
      } else if (this.botTeams.has(teamId)) {
        const player = this.players[teamId];
        const decision = chooseBotGrowthRoute({
          personality: this.brains[teamId].personality,
          nextThreatLevel: this.rules.threatLevels[waveNumber] ?? null,
          levels: player.growth.levels,
          mainRoute: player.growth.mainRoute,
          choices: this.pendingGrowthChoices[teamId],
        });
        if (decision !== null) this.chooseGrowth(teamId, decision.route, 'bot');
      }
    }
  }

  private spawnWave(threatLevel: number): void {
    const activeTeams = this.teamIds.filter((teamId) => !this.players[teamId].eliminated);
    const plan = createSpawnPlan(threatLevel, activeTeams);
    const monsters: MutableMonster[] = [];
    let waveOrdinal = 0;
    for (const group of plan.groups) {
      for (const archetype of ['melee', 'ranged', 'siege', 'elite', 'boss'] as const) {
        const count = group.composition[archetype];
        for (let index = 0; index < count; index += 1) {
          const stats = monsterStats(archetype, threatLevel);
          const spawnPoint = planMonsterSpawnPosition(group.direction, archetype, index, count);
          const targetTeamId = allocateMonsterTarget(
            this.seed + threatLevel - 1,
            waveOrdinal,
            activeTeams,
          );
          waveOrdinal += 1;
          monsters.push({
            id: `monster-${++this.monsterSerial}`,
            archetype,
            position: { ...spawnPoint },
            hp: stats.hp,
            maxHp: stats.hp,
            visualScale: archetype === 'boss' ? plan.boss?.visualScale ?? 3.4 : stats.scale,
            targetTeamId,
            targetKind: 'core',
            targetId: `${targetTeamId}-core`,
            attackCooldown: index * 0.05,
            thinkCooldown: 0,
            facing: group.direction === 'north'
              ? 'down'
              : group.direction === 'south'
                ? 'up'
                : group.direction === 'east'
                  ? 'left'
                  : 'right',
            actionState: 'idle',
            actionStartedAt: this.elapsedSeconds,
            actionStateUntil: this.elapsedSeconds,
            previousPosition: { ...spawnPoint },
            removalAt: null,
            retreatTarget: null,
            attackSequence: 0,
          });
        }
      }
    }
    this.monsters = monsters;
    this.emit({
      code: 'WAVE_SPAWN',
      message: `威胁${threatLevel}妖潮已进入战场`,
      value: monsters.length,
    });
  }

  private emit(event: Omit<LocalMatchEvent, 'serial' | 'atSeconds'>): void {
    const stampedEvent: LocalMatchEvent = {
      serial: ++this.eventSerial,
      atSeconds: this.elapsedSeconds,
      ...event,
    };
    this.playtestTelemetry = recordPlaytestEvent(this.playtestTelemetry, stampedEvent);
    this.events.push(stampedEvent);
    if (this.events.length > 100) this.events.splice(0, this.events.length - 100);
  }

  private startAction(
    actor: MutablePlayer | MutableMonster,
    action: ActorAction,
    durationSeconds: number,
  ): void {
    actor.actionState = action;
    actor.actionStartedAt = this.elapsedSeconds;
    actor.actionStateUntil = this.elapsedSeconds + durationSeconds;
  }

  private startHurt(actor: MutablePlayer | MutableMonster, durationSeconds: number): void {
    if (actor.actionState === 'hurt' && this.elapsedSeconds < actor.actionStateUntil) return;
    if (
      (actor.actionState === 'attack' || actor.actionState === 'quake') &&
      this.elapsedSeconds < actor.actionStateUntil
    ) return;
    this.startAction(actor, 'hurt', durationSeconds);
  }

  private interruptRetreatCharge(player: MutablePlayer): void {
    if (player.retreatChargeRemaining <= 0) return;
    player.retreatChargeRemaining = 0;
    player.retreatDestination = null;
    this.emit({
      code: 'RETREAT_INTERRUPTED',
      message: `${player.displayName}撤退被打断`,
      teamId: player.id,
      sourceId: player.id,
      targetId: player.id,
      sourcePosition: { ...player.position },
      targetPosition: { ...player.position },
    });
  }

  private stageSurvivingMonsterRetreats(threatLevel: number): void {
    for (const monster of this.monsters) {
      if (monster.hp <= 0 || (threatLevel >= 7 && monster.archetype === 'boss')) continue;
      monster.retreatTarget = nearestBoundaryExit(monster.position);
      monster.removalAt = this.elapsedSeconds + 1.8;
      this.startAction(monster, 'retreat', 1.8);
    }
  }

  private stageDefeatedMonsters(): void {
    for (const monster of this.monsters) {
      if (monster.hp > 0 || monster.removalAt !== null) continue;
      this.startAction(monster, 'dissolve', 0.5);
      monster.removalAt = this.elapsedSeconds + 0.5;
    }
  }

  private removeExpiredMonsters(): void {
    this.monsters = this.monsters.filter(
      (monster) => monster.removalAt === null || this.elapsedSeconds < monster.removalAt,
    );
  }

  private asTeamId(value: string | null): TeamId | null {
    return value === 'blue' || value === 'red' || value === 'amber' || value === 'violet'
      ? value
      : null;
  }

  private maximumPlayerHp(player: Pick<MutablePlayer, 'growth' | 'resourceContribution'>): number {
    return Math.round(
      100
      * player.growth.maxHpMultiplier
      * heroFormStats(player.resourceContribution.formStage).maxHpMultiplier,
    );
  }
}

function distance(left: WorldPoint, right: WorldPoint): number {
  return Math.hypot(left.x - right.x, left.y - right.y);
}

function direction(from: WorldPoint, to: WorldPoint): WorldPoint {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  return length <= 0.0001 ? { x: 0, y: 0 } : { x: dx / length, y: dy / length };
}

function moveTowards(from: WorldPoint, to: WorldPoint, maximumDistance: number): WorldPoint {
  const remaining = distance(from, to);
  if (remaining <= maximumDistance || remaining <= 0.0001) return { ...to };
  const movement = direction(from, to);
  return {
    x: from.x + movement.x * maximumDistance,
    y: from.y + movement.y * maximumDistance,
  };
}

function normalize(point: WorldPoint): WorldPoint {
  const length = Math.hypot(point.x, point.y);
  return length <= 0.0001 ? { x: 0, y: 0 } : { x: point.x / length, y: point.y / length };
}

function monsterNumericId(id: string): number {
  const value = Number.parseInt(id.slice(id.lastIndexOf('-') + 1), 10);
  return Number.isFinite(value) ? value : 0;
}

function monsterAttackRange(archetype: MonsterArchetype): number {
  return archetype === 'ranged' ? 105 : archetype === 'boss' ? 95 : 48;
}

function monsterMoveSpeed(archetype: MonsterArchetype): number {
  return archetype === 'siege' ? 34 : archetype === 'boss' ? 28 : archetype === 'elite' ? 54 : 48;
}

function monsterAttackDamage(archetype: MonsterArchetype): number {
  switch (archetype) {
    case 'melee': return 7;
    case 'ranged': return 6;
    case 'siege': return 16;
    case 'elite': return 14;
    case 'boss': return 28;
  }
}

function nearestBoundaryExit(position: WorldPoint): WorldPoint {
  const candidates = [
    { distance: Math.abs(position.x - MAP_BOUNDS.minX), point: { x: MAP_BOUNDS.minX - 60, y: position.y } },
    { distance: Math.abs(MAP_BOUNDS.maxX - position.x), point: { x: MAP_BOUNDS.maxX + 60, y: position.y } },
    { distance: Math.abs(position.y - MAP_BOUNDS.minY), point: { x: position.x, y: MAP_BOUNDS.minY - 60 } },
    { distance: Math.abs(MAP_BOUNDS.maxY - position.y), point: { x: position.x, y: MAP_BOUNDS.maxY + 60 } },
  ];
  candidates.sort((left, right) => left.distance - right.distance);
  return candidates[0].point;
}

function buildingMaximumHp(buildingType: BuildingType, level: number): number {
  const clampedLevel = Math.max(1, Math.floor(level));
  const baseHp = buildingType === 'tower' ? 120 : buildingType === 'barracks' ? 160 : 220;
  return baseHp + (clampedLevel - 1) * Math.round(baseHp * 0.55);
}

function initialBuildPriority(teamId: TeamId): BuildingType {
  if (teamId === 'red' || teamId === 'violet') return 'barracks';
  if (teamId === 'amber') return 'territoryMarker';
  return 'tower';
}

function inactiveCatchupState(): CatchupState {
  return { active: false, gatherMultiplier: 1, reason: null };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function monsterStats(
  archetype: MonsterArchetype,
  threatLevel: number,
): { readonly hp: number; readonly scale: number } {
  const threatHp = 1 + (threatLevel - 1) * 0.12;
  const base = {
    melee: { hp: 38, scale: 0.8 },
    ranged: { hp: 32, scale: 0.9 },
    siege: { hp: 115, scale: 1.6 },
    elite: { hp: 150, scale: 2 },
    boss: { hp: 900, scale: 3.4 },
  }[archetype];
  return { hp: Math.round(base.hp * threatHp), scale: base.scale };
}

function createSpawnSlots(
  activeTeamIds: readonly TeamId[],
  rotation: 0 | 1 | 2 | 3,
): Record<TeamId, TeamId> {
  const slots: Record<TeamId, TeamId> = {
    blue: 'blue',
    red: 'red',
    amber: 'amber',
    violet: 'violet',
  };
  if (activeTeamIds.length === 0) return slots;
  for (const [index, teamId] of activeTeamIds.entries()) {
    slots[teamId] = activeTeamIds[(index + rotation) % activeTeamIds.length];
  }
  return slots;
}

function monsterCoreDamageText(archetype: MonsterArchetype): string {
  switch (archetype) {
    case 'boss': return '妖潮首领重击';
    case 'siege': return '攻城妖轰击';
    case 'elite': return '精英妖兽突破';
    case 'ranged': return '远程妖兽齐射';
    case 'melee': return '妖潮突破';
  }
}
