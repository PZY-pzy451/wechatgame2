import {
  advanceCatchupTelemetry,
  createCatchupTelemetry,
  recordCatchupBonusMaterial,
  snapshotCatchupTelemetry,
  type CatchupTelemetrySnapshot,
} from './CatchupTelemetry';

export type PlaytestTeamId = 'blue' | 'red' | 'amber' | 'violet';

export interface PlaytestTelemetryEvent {
  readonly code: string;
  readonly atSeconds: number;
  readonly teamId?: PlaytestTeamId;
  readonly value?: number;
}

export interface PlaytestMilestones {
  readonly firstCollectSeconds: number | null;
  readonly firstDepositSeconds: number | null;
  readonly firstBuildFundedSeconds: number | null;
  readonly firstBuildCompleteSeconds: number | null;
  readonly firstFormStageUpSeconds: number | null;
  readonly firstGrowthSeconds: number | null;
  readonly firstSkillSeconds: number | null;
  readonly firstRetreatSeconds: number | null;
  readonly firstDefeatSeconds: number | null;
  readonly firstCoreDestroyedSeconds: number | null;
}

export interface PlaytestTotals {
  readonly collected: number;
  readonly deposited: number;
  readonly dropped: number;
  readonly largestSingleDrop: number;
  readonly defeats: number;
  readonly skillsUsed: number;
  readonly retreats: number;
  readonly growthChoices: number;
  readonly buildsCompleted: number;
  readonly buildingUpgrades: number;
  readonly formStageUps: number;
  readonly buildCommitments: number;
  readonly recoveryObjectivesAssigned: number;
  readonly recoveryObjectivesReached: number;
}

export type GrowthDecisionSource = 'player' | 'bot' | 'timeout';

export interface GrowthDecisionRecord {
  readonly source: GrowthDecisionSource;
  readonly decisionSeconds: number;
  readonly cardSlot: 0 | 1 | 2;
}

export interface GrowthDecisionTotals {
  readonly choices: number;
  readonly playerChoices: number;
  readonly botChoices: number;
  readonly timeouts: number;
  readonly totalDecisionSeconds: number;
  readonly cardSlotCounts: readonly [number, number, number];
}

export interface PlaytestTelemetrySnapshot {
  readonly activeTeamIds: readonly PlaytestTeamId[];
  readonly milestones: Readonly<Record<PlaytestTeamId, PlaytestMilestones>>;
  readonly totals: Readonly<Record<PlaytestTeamId, PlaytestTotals>>;
  readonly growthDecisions: Readonly<Record<PlaytestTeamId, GrowthDecisionTotals>>;
  readonly matchFinishedSeconds: number | null;
  readonly catchup: CatchupTelemetrySnapshot;
}

export type PlaytestTelemetry = PlaytestTelemetrySnapshot;

const ALL_TEAM_IDS: readonly PlaytestTeamId[] = ['blue', 'red', 'amber', 'violet'];

function emptyMilestones(): PlaytestMilestones {
  return {
    firstCollectSeconds: null,
    firstDepositSeconds: null,
    firstBuildFundedSeconds: null,
    firstBuildCompleteSeconds: null,
    firstFormStageUpSeconds: null,
    firstGrowthSeconds: null,
    firstSkillSeconds: null,
    firstRetreatSeconds: null,
    firstDefeatSeconds: null,
    firstCoreDestroyedSeconds: null,
  };
}

function emptyTotals(): PlaytestTotals {
  return {
    collected: 0,
    deposited: 0,
    dropped: 0,
    largestSingleDrop: 0,
    defeats: 0,
    skillsUsed: 0,
    retreats: 0,
    growthChoices: 0,
    buildsCompleted: 0,
    buildingUpgrades: 0,
    formStageUps: 0,
    buildCommitments: 0,
    recoveryObjectivesAssigned: 0,
    recoveryObjectivesReached: 0,
  };
}

function emptyGrowthDecisions(): GrowthDecisionTotals {
  return {
    choices: 0,
    playerChoices: 0,
    botChoices: 0,
    timeouts: 0,
    totalDecisionSeconds: 0,
    cardSlotCounts: [0, 0, 0],
  };
}

function createMilestoneRecord(): Record<PlaytestTeamId, PlaytestMilestones> {
  return {
    blue: emptyMilestones(),
    red: emptyMilestones(),
    amber: emptyMilestones(),
    violet: emptyMilestones(),
  };
}

function createTotalsRecord(): Record<PlaytestTeamId, PlaytestTotals> {
  return {
    blue: emptyTotals(),
    red: emptyTotals(),
    amber: emptyTotals(),
    violet: emptyTotals(),
  };
}

function createGrowthDecisionRecord(): Record<PlaytestTeamId, GrowthDecisionTotals> {
  return {
    blue: emptyGrowthDecisions(),
    red: emptyGrowthDecisions(),
    amber: emptyGrowthDecisions(),
    violet: emptyGrowthDecisions(),
  };
}

export function createPlaytestTelemetry(
  activeTeamIds: readonly PlaytestTeamId[],
): PlaytestTelemetry {
  const uniqueActiveTeamIds = ALL_TEAM_IDS.filter((teamId) => activeTeamIds.includes(teamId));
  return {
    activeTeamIds: uniqueActiveTeamIds,
    milestones: createMilestoneRecord(),
    totals: createTotalsRecord(),
    growthDecisions: createGrowthDecisionRecord(),
    matchFinishedSeconds: null,
    catchup: createCatchupTelemetry(uniqueActiveTeamIds).teams,
  };
}

export function recordPlaytestGrowthDecision(
  state: PlaytestTelemetry,
  teamId: PlaytestTeamId,
  decision: GrowthDecisionRecord,
): PlaytestTelemetry {
  if (!state.activeTeamIds.includes(teamId)) return state;
  if (!Number.isFinite(decision.decisionSeconds) || decision.decisionSeconds < 0) {
    throw new RangeError('decisionSeconds must be finite and non-negative');
  }
  if (![0, 1, 2].includes(decision.cardSlot)) {
    throw new RangeError('cardSlot must be 0, 1, or 2');
  }
  const current = state.growthDecisions[teamId];
  const slots = [...current.cardSlotCounts] as [number, number, number];
  slots[decision.cardSlot] += 1;
  const next: GrowthDecisionTotals = {
    choices: current.choices + 1,
    playerChoices: current.playerChoices + Number(decision.source === 'player'),
    botChoices: current.botChoices + Number(decision.source === 'bot'),
    timeouts: current.timeouts + Number(decision.source === 'timeout'),
    totalDecisionSeconds: current.totalDecisionSeconds + decision.decisionSeconds,
    cardSlotCounts: slots,
  };
  return {
    ...state,
    growthDecisions: { ...state.growthDecisions, [teamId]: next },
  };
}

export function recordPlaytestCatchupActivity(
  state: PlaytestTelemetry,
  teamId: PlaytestTeamId,
  wasActive: boolean,
  isActive: boolean,
  deltaSeconds: number,
): PlaytestTelemetry {
  const previous = { activeTeamIds: state.activeTeamIds, teams: state.catchup };
  const catchup = advanceCatchupTelemetry(previous, teamId, wasActive, isActive, deltaSeconds);
  return catchup === previous ? state : { ...state, catchup: catchup.teams };
}

export function recordPlaytestCatchupBonusMaterial(
  state: PlaytestTelemetry,
  teamId: PlaytestTeamId,
  amount: number,
): PlaytestTelemetry {
  const previous = { activeTeamIds: state.activeTeamIds, teams: state.catchup };
  const catchup = recordCatchupBonusMaterial(previous, teamId, amount);
  return catchup === previous ? state : { ...state, catchup: catchup.teams };
}

function milestoneKeyFor(code: string): keyof PlaytestMilestones | null {
  switch (code) {
    case 'COLLECT': return 'firstCollectSeconds';
    case 'DEPOSIT': return 'firstDepositSeconds';
    case 'BUILD_FUNDED': return 'firstBuildFundedSeconds';
    case 'BUILD_COMPLETE': return 'firstBuildCompleteSeconds';
    case 'FORM_STAGE_UP': return 'firstFormStageUpSeconds';
    case 'GROWTH_APPLIED': return 'firstGrowthSeconds';
    case 'ACTIVE_SKILL': return 'firstSkillSeconds';
    case 'RETREAT_STARTED': return 'firstRetreatSeconds';
    case 'PLAYER_DEFEATED': return 'firstDefeatSeconds';
    case 'CORE_DESTROYED': return 'firstCoreDestroyedSeconds';
    default: return null;
  }
}

function normalizedAmount(value: number | undefined): number {
  return value !== undefined && Number.isFinite(value) ? Math.max(0, value) : 0;
}

function updateTotals(totals: PlaytestTotals, event: PlaytestTelemetryEvent): PlaytestTotals {
  const value = normalizedAmount(event.value);
  switch (event.code) {
    case 'COLLECT': return { ...totals, collected: totals.collected + value };
    case 'DEPOSIT': return { ...totals, deposited: totals.deposited + value };
    case 'RESOURCE_DROPPED': return {
      ...totals,
      dropped: totals.dropped + value,
      largestSingleDrop: Math.max(totals.largestSingleDrop, value),
    };
    case 'PLAYER_DEFEATED': return { ...totals, defeats: totals.defeats + 1 };
    case 'ACTIVE_SKILL': return { ...totals, skillsUsed: totals.skillsUsed + 1 };
    case 'RETREAT_STARTED': return { ...totals, retreats: totals.retreats + 1 };
    case 'GROWTH_APPLIED': return { ...totals, growthChoices: totals.growthChoices + 1 };
    case 'BUILD_COMPLETE': return {
      ...totals,
      buildsCompleted: totals.buildsCompleted + 1,
      buildingUpgrades: totals.buildingUpgrades + Number(value > 1),
    };
    case 'FORM_STAGE_UP': return { ...totals, formStageUps: totals.formStageUps + 1 };
    case 'BUILD_PRIORITY_CHANGED': return {
      ...totals,
      buildCommitments: totals.buildCommitments + 1,
    };
    case 'RECOVERY_OBJECTIVE_ASSIGNED': return {
      ...totals,
      recoveryObjectivesAssigned: totals.recoveryObjectivesAssigned + 1,
    };
    case 'RECOVERY_OBJECTIVE_REACHED': return {
      ...totals,
      recoveryObjectivesReached: totals.recoveryObjectivesReached + 1,
    };
    default: return totals;
  }
}

export function recordPlaytestEvent(
  state: PlaytestTelemetry,
  event: PlaytestTelemetryEvent,
): PlaytestTelemetry {
  if (event.code === 'MATCH_FINISHED') {
    if (state.matchFinishedSeconds !== null || !Number.isFinite(event.atSeconds)) return state;
    return { ...state, matchFinishedSeconds: Math.max(0, event.atSeconds) };
  }

  const teamId = event.teamId;
  if (teamId === undefined || !state.activeTeamIds.includes(teamId)) return state;
  const milestoneKey = milestoneKeyFor(event.code);
  const currentMilestones = state.milestones[teamId];
  const currentTotals = state.totals[teamId];
  const nextTotals = updateTotals(currentTotals, event);
  const shouldSetMilestone = milestoneKey !== null
    && currentMilestones[milestoneKey] === null
    && Number.isFinite(event.atSeconds);
  if (!shouldSetMilestone && nextTotals === currentTotals) return state;

  const nextMilestones = shouldSetMilestone
    ? { ...currentMilestones, [milestoneKey as keyof PlaytestMilestones]: Math.max(0, event.atSeconds) }
    : currentMilestones;
  return {
    ...state,
    milestones: nextMilestones === currentMilestones
      ? state.milestones
      : { ...state.milestones, [teamId]: nextMilestones },
    totals: nextTotals === currentTotals
      ? state.totals
      : { ...state.totals, [teamId]: nextTotals },
  };
}

export function snapshotPlaytestTelemetry(
  state: PlaytestTelemetry,
): PlaytestTelemetrySnapshot {
  return {
    activeTeamIds: [...state.activeTeamIds],
    milestones: {
      blue: { ...state.milestones.blue },
      red: { ...state.milestones.red },
      amber: { ...state.milestones.amber },
      violet: { ...state.milestones.violet },
    },
    totals: {
      blue: { ...state.totals.blue },
      red: { ...state.totals.red },
      amber: { ...state.totals.amber },
      violet: { ...state.totals.violet },
    },
    growthDecisions: {
      blue: { ...state.growthDecisions.blue, cardSlotCounts: [...state.growthDecisions.blue.cardSlotCounts] as [number, number, number] },
      red: { ...state.growthDecisions.red, cardSlotCounts: [...state.growthDecisions.red.cardSlotCounts] as [number, number, number] },
      amber: { ...state.growthDecisions.amber, cardSlotCounts: [...state.growthDecisions.amber.cardSlotCounts] as [number, number, number] },
      violet: { ...state.growthDecisions.violet, cardSlotCounts: [...state.growthDecisions.violet.cardSlotCounts] as [number, number, number] },
    },
    matchFinishedSeconds: state.matchFinishedSeconds,
    catchup: snapshotCatchupTelemetry({ activeTeamIds: state.activeTeamIds, teams: state.catchup }),
  };
}
