export interface FinalCollapseState {
  readonly active: true;
  readonly resourceRespawnsEnabled: false;
  readonly coreProtectionEnabled: false;
  readonly centerObjectiveActive: true;
  readonly centerObjectiveOwnerId: string | null;
  readonly centerCaptureTeamId: string | null;
  readonly centerCaptureProgress: number;
  readonly survivingCoreIds: readonly string[];
}

export function createFinalCollapse(coreOwnerIds: readonly string[]): FinalCollapseState {
  const unique = Array.from(new Set(coreOwnerIds));
  if (unique.some((id) => id.length === 0)) {
    throw new RangeError('core owner ids must be non-empty');
  }
  return {
    active: true,
    resourceRespawnsEnabled: false,
    coreProtectionEnabled: false,
    centerObjectiveActive: true,
    centerObjectiveOwnerId: null,
    centerCaptureTeamId: null,
    centerCaptureProgress: 0,
    survivingCoreIds: unique,
  };
}

export function claimCenterObjective(
  state: FinalCollapseState,
  ownerId: string,
): FinalCollapseState {
  if (!state.survivingCoreIds.includes(ownerId)) {
    throw new Error(`eliminated owner ${ownerId} cannot claim the center objective`);
  }
  return {
    ...state,
    centerObjectiveOwnerId: ownerId,
    centerCaptureTeamId: null,
    centerCaptureProgress: 0,
  };
}

const CENTER_CAPTURE_SECONDS = 3;

export function advanceCenterCapture(
  state: FinalCollapseState,
  occupyingOwnerIds: readonly string[],
  deltaSeconds: number,
): FinalCollapseState {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
    throw new RangeError(`deltaSeconds must be finite and non-negative; received ${deltaSeconds}`);
  }
  const occupants = Array.from(new Set(occupyingOwnerIds));
  if (occupants.some((id) => !state.survivingCoreIds.includes(id))) {
    throw new Error('eliminated owners cannot capture the center objective');
  }
  if (occupants.length !== 1 || occupants[0] === state.centerObjectiveOwnerId) {
    return { ...state, centerCaptureTeamId: null, centerCaptureProgress: 0 };
  }

  const candidate = occupants[0];
  const previousProgress = state.centerCaptureTeamId === candidate
    ? state.centerCaptureProgress
    : 0;
  const centerCaptureProgress = Math.min(1, previousProgress + deltaSeconds / CENTER_CAPTURE_SECONDS);
  if (centerCaptureProgress >= 1) return claimCenterObjective(state, candidate);
  return { ...state, centerCaptureTeamId: candidate, centerCaptureProgress };
}

export function removeDestroyedCore(
  state: FinalCollapseState,
  ownerId: string,
): FinalCollapseState {
  return {
    ...state,
    survivingCoreIds: state.survivingCoreIds.filter((id) => id !== ownerId),
    centerObjectiveOwnerId:
      state.centerObjectiveOwnerId === ownerId ? null : state.centerObjectiveOwnerId,
    centerCaptureTeamId:
      state.centerCaptureTeamId === ownerId ? null : state.centerCaptureTeamId,
    centerCaptureProgress:
      state.centerCaptureTeamId === ownerId ? 0 : state.centerCaptureProgress,
  };
}

export function getBuildingDamageMultiplier(
  state: FinalCollapseState,
  attackerId: string,
): number {
  return state.centerObjectiveOwnerId === attackerId ? 1.25 : 1;
}

export function getFinalPressureMultiplier(remainingSeconds: number): number {
  if (!Number.isFinite(remainingSeconds)) {
    throw new RangeError('remainingSeconds must be finite');
  }
  return remainingSeconds <= 0 ? 2 : 1;
}

export function resolveFinalWinner(state: FinalCollapseState): string | null {
  return state.survivingCoreIds.length === 1 ? state.survivingCoreIds[0] : null;
}
