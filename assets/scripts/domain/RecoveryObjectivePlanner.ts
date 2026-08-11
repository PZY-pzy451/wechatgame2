export interface RecoveryPoint {
  readonly x: number;
  readonly y: number;
}

export interface RecoveryResourceCandidate {
  readonly id: string;
  readonly type: 'material' | 'soul';
  readonly rare: boolean;
  readonly position: RecoveryPoint;
  readonly remaining: number;
  readonly sourceKind: 'world' | 'defeat-drop';
  readonly droppedByTeamId: string | null;
}

export interface RecoveryBuildingCandidate {
  readonly id: string;
  readonly teamId: string;
  readonly position: RecoveryPoint;
  readonly phase: string;
}

export type RecoveryObjectiveKind = 'reclaim-drop' | 'repair-line' | 'safe-material';

export interface RecoveryObjective {
  readonly kind: RecoveryObjectiveKind;
  readonly targetId: string;
  readonly position: RecoveryPoint;
}

export interface RecoveryObjectiveInput {
  readonly teamId: string;
  readonly homePosition: RecoveryPoint;
  readonly resources: readonly RecoveryResourceCandidate[];
  readonly buildings: readonly RecoveryBuildingCandidate[];
}

export function planRecoveryObjective(
  input: RecoveryObjectiveInput,
): RecoveryObjective | null {
  const ownDrop = nearest(input.homePosition, input.resources.filter((resource) =>
    resource.remaining > 0
    && resource.sourceKind === 'defeat-drop'
    && resource.droppedByTeamId === input.teamId
  ));
  if (ownDrop !== null) return objective('reclaim-drop', ownDrop);

  const unfinishedDefense = nearest(input.homePosition, input.buildings.filter((building) =>
    building.teamId === input.teamId && building.phase !== 'complete'
  ));
  if (unfinishedDefense !== null) return objective('repair-line', unfinishedDefense);

  const safeMaterial = nearest(input.homePosition, input.resources.filter((resource) =>
    resource.remaining > 0
    && resource.sourceKind === 'world'
    && resource.type === 'material'
    && !resource.rare
  ));
  return safeMaterial === null ? null : objective('safe-material', safeMaterial);
}

function objective(
  kind: RecoveryObjectiveKind,
  candidate: { readonly id: string; readonly position: RecoveryPoint },
): RecoveryObjective {
  return { kind, targetId: candidate.id, position: { ...candidate.position } };
}

function nearest<T extends { readonly id: string; readonly position: RecoveryPoint }>(
  origin: RecoveryPoint,
  candidates: readonly T[],
): T | null {
  return [...candidates].sort((left, right) =>
    distanceSquared(origin, left.position) - distanceSquared(origin, right.position)
    || left.id.localeCompare(right.id)
  )[0] ?? null;
}

function distanceSquared(left: RecoveryPoint, right: RecoveryPoint): number {
  const dx = left.x - right.x;
  const dy = left.y - right.y;
  return dx * dx + dy * dy;
}
