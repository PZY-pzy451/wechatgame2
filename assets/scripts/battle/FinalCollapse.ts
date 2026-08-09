export interface FinalCollapseState {
  readonly active: true;
  readonly resourceRespawnsEnabled: false;
  readonly coreProtectionEnabled: false;
  readonly centerObjectiveActive: true;
  readonly centerObjectiveOwnerId: string | null;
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
  return { ...state, centerObjectiveOwnerId: ownerId };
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
  };
}

export function getBuildingDamageMultiplier(
  state: FinalCollapseState,
  attackerId: string,
): number {
  return state.centerObjectiveOwnerId === attackerId ? 1.25 : 1;
}

export function resolveFinalWinner(state: FinalCollapseState): string | null {
  return state.survivingCoreIds.length === 1 ? state.survivingCoreIds[0] : null;
}
