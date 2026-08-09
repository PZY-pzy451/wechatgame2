export type InteractableKind =
  | 'ownDeposit'
  | 'combatLock'
  | 'buildSite'
  | 'rareResource'
  | 'normalResource';

export interface InteractableCandidate {
  readonly id: string;
  readonly kind: InteractableKind;
  readonly distance: number;
  readonly inRange: boolean;
  readonly enabled: boolean;
}

const PRIORITY: Readonly<Record<InteractableKind, number>> = {
  ownDeposit: 0,
  combatLock: 1,
  buildSite: 2,
  rareResource: 3,
  normalResource: 4,
};

export function selectActiveInteraction(
  candidates: readonly InteractableCandidate[],
): InteractableCandidate | null {
  const eligible = candidates.filter(
    (candidate) => candidate.enabled && candidate.inRange && Number.isFinite(candidate.distance),
  );

  if (eligible.length === 0) {
    return null;
  }

  return [...eligible].sort((left, right) => {
    const priorityDifference = PRIORITY[left.kind] - PRIORITY[right.kind];
    if (priorityDifference !== 0) {
      return priorityDifference;
    }
    const distanceDifference = left.distance - right.distance;
    return distanceDifference !== 0 ? distanceDifference : left.id.localeCompare(right.id);
  })[0];
}

