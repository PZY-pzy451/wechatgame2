import type { InteractableCandidate } from '../domain/AutoInteractionRules';

export interface DepositZoneState {
  readonly id: string;
  readonly ownerId: string;
}

export function createDepositCandidate(
  zone: DepositZoneState,
  actorOwnerId: string,
  distance: number,
  inRange: boolean,
): InteractableCandidate {
  return {
    id: zone.id,
    kind: 'ownDeposit',
    distance,
    inRange,
    enabled: zone.ownerId === actorOwnerId,
  };
}

