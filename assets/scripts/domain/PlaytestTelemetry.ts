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
  readonly defeats: number;
  readonly retreats: number;
  readonly growthChoices: number;
  readonly buildsCompleted: number;
}

export interface PlaytestTelemetrySnapshot {
  readonly activeTeamIds: readonly PlaytestTeamId[];
  readonly milestones: Readonly<Record<PlaytestTeamId, PlaytestMilestones>>;
  readonly totals: Readonly<Record<PlaytestTeamId, PlaytestTotals>>;
  readonly matchFinishedSeconds: number | null;
}

export type PlaytestTelemetry = PlaytestTelemetrySnapshot;

const ALL_TEAM_IDS: readonly PlaytestTeamId[] = ['blue', 'red', 'amber', 'violet'];

function emptyMilestones(): PlaytestMilestones {
  return {
    firstCollectSeconds: null,
    firstDepositSeconds: null,
    firstBuildFundedSeconds: null,
    firstBuildCompleteSeconds: null,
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
    defeats: 0,
    retreats: 0,
    growthChoices: 0,
    buildsCompleted: 0,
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

export function createPlaytestTelemetry(
  activeTeamIds: readonly PlaytestTeamId[],
): PlaytestTelemetry {
  const uniqueActiveTeamIds = ALL_TEAM_IDS.filter((teamId) => activeTeamIds.includes(teamId));
  return {
    activeTeamIds: uniqueActiveTeamIds,
    milestones: createMilestoneRecord(),
    totals: createTotalsRecord(),
    matchFinishedSeconds: null,
  };
}

function milestoneKeyFor(code: string): keyof PlaytestMilestones | null {
  switch (code) {
    case 'COLLECT': return 'firstCollectSeconds';
    case 'DEPOSIT': return 'firstDepositSeconds';
    case 'BUILD_FUNDED': return 'firstBuildFundedSeconds';
    case 'BUILD_COMPLETE': return 'firstBuildCompleteSeconds';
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
    case 'RESOURCE_DROPPED': return { ...totals, dropped: totals.dropped + value };
    case 'PLAYER_DEFEATED': return { ...totals, defeats: totals.defeats + 1 };
    case 'RETREAT_STARTED': return { ...totals, retreats: totals.retreats + 1 };
    case 'GROWTH_APPLIED': return { ...totals, growthChoices: totals.growthChoices + 1 };
    case 'BUILD_COMPLETE': return { ...totals, buildsCompleted: totals.buildsCompleted + 1 };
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
    matchFinishedSeconds: state.matchFinishedSeconds,
  };
}
