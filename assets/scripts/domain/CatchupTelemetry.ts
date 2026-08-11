export type CatchupTelemetryTeamId = 'blue' | 'red' | 'amber' | 'violet';

export interface CatchupTelemetryEntry {
  readonly activations: number;
  readonly activeSeconds: number;
  readonly bonusMaterialCollected: number;
  readonly everActivated: boolean;
}

export type CatchupTelemetrySnapshot = Readonly<Record<CatchupTelemetryTeamId, CatchupTelemetryEntry>>;

export interface CatchupTelemetry {
  readonly activeTeamIds: readonly CatchupTelemetryTeamId[];
  readonly teams: CatchupTelemetrySnapshot;
}

const TEAM_IDS: readonly CatchupTelemetryTeamId[] = ['blue', 'red', 'amber', 'violet'];

function emptyEntry(): CatchupTelemetryEntry {
  return {
    activations: 0,
    activeSeconds: 0,
    bonusMaterialCollected: 0,
    everActivated: false,
  };
}

export function createCatchupTelemetry(
  activeTeamIds: readonly CatchupTelemetryTeamId[],
): CatchupTelemetry {
  return {
    activeTeamIds: TEAM_IDS.filter((teamId) => activeTeamIds.includes(teamId)),
    teams: {
      blue: emptyEntry(),
      red: emptyEntry(),
      amber: emptyEntry(),
      violet: emptyEntry(),
    },
  };
}

export function advanceCatchupTelemetry(
  state: CatchupTelemetry,
  teamId: CatchupTelemetryTeamId,
  wasActive: boolean,
  isActive: boolean,
  deltaSeconds: number,
): CatchupTelemetry {
  assertFiniteNonNegative(deltaSeconds, 'deltaSeconds');
  if (!state.activeTeamIds.includes(teamId)) return state;
  const current = state.teams[teamId];
  const activated = isActive && !wasActive;
  if (!isActive && !activated) return state;
  return updateEntry(state, teamId, {
    activations: current.activations + Number(activated),
    activeSeconds: current.activeSeconds + (isActive ? deltaSeconds : 0),
    bonusMaterialCollected: current.bonusMaterialCollected,
    everActivated: current.everActivated || activated,
  });
}

export function recordCatchupBonusMaterial(
  state: CatchupTelemetry,
  teamId: CatchupTelemetryTeamId,
  amount: number,
): CatchupTelemetry {
  assertFiniteNonNegative(amount, 'amount');
  if (!state.activeTeamIds.includes(teamId) || amount === 0) return state;
  const current = state.teams[teamId];
  return updateEntry(state, teamId, {
    ...current,
    bonusMaterialCollected: current.bonusMaterialCollected + amount,
  });
}

export function snapshotCatchupTelemetry(state: CatchupTelemetry): CatchupTelemetrySnapshot {
  return {
    blue: { ...state.teams.blue },
    red: { ...state.teams.red },
    amber: { ...state.teams.amber },
    violet: { ...state.teams.violet },
  };
}

function updateEntry(
  state: CatchupTelemetry,
  teamId: CatchupTelemetryTeamId,
  entry: CatchupTelemetryEntry,
): CatchupTelemetry {
  return { ...state, teams: { ...state.teams, [teamId]: entry } };
}

function assertFiniteNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be finite and non-negative; received ${value}`);
  }
}
