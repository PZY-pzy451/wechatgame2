import type { BuildSiteState, BuildingType } from './BuildRules';

export interface BuildPriorityPoint {
  readonly x: number;
  readonly y: number;
}

export interface BuildPriorityActor {
  readonly teamId: string;
  readonly position: BuildPriorityPoint;
}

export interface BuildPriorityCandidate<T extends BuildSiteState = BuildSiteState> {
  readonly teamId: string;
  readonly position: BuildPriorityPoint;
  readonly state: T;
}

export interface BuildCommitmentState {
  readonly defaultPriority: BuildingType;
  readonly preferred: BuildingType;
  readonly remainingSeconds: number;
  readonly activeSiteId: string | null;
  readonly nearbySiteId: string | null;
  readonly commitmentStarted: boolean;
}

function distanceSquared(left: BuildPriorityPoint, right: BuildPriorityPoint): number {
  const dx = left.x - right.x;
  const dy = left.y - right.y;
  return dx * dx + dy * dy;
}

export function selectNearbyBuildPriority(
  actor: BuildPriorityActor,
  candidates: readonly BuildPriorityCandidate[],
  radius: number,
  current: BuildingType,
): BuildingType {
  return findNearbyBuildSite(actor, candidates, radius)?.state.buildingType ?? current;
}

export function findNearbyBuildSite<T extends BuildSiteState>(
  actor: BuildPriorityActor,
  candidates: readonly BuildPriorityCandidate<T>[],
  radius: number,
): BuildPriorityCandidate<T> | null {
  if (!Number.isFinite(radius) || radius < 0) return null;
  const radiusSquared = radius * radius;
  const nearest = candidates
    .filter((candidate) =>
      candidate.teamId === actor.teamId
      && candidate.state.phase !== 'complete'
      && distanceSquared(candidate.position, actor.position) <= radiusSquared
    )
    .sort((left, right) =>
      distanceSquared(left.position, actor.position) - distanceSquared(right.position, actor.position)
      || left.state.id.localeCompare(right.state.id)
    )[0];
  return nearest ?? null;
}

export function createBuildCommitmentState(
  defaultPriority: BuildingType,
): BuildCommitmentState {
  return {
    defaultPriority,
    preferred: defaultPriority,
    remainingSeconds: 0,
    activeSiteId: null,
    nearbySiteId: null,
    commitmentStarted: false,
  };
}

export function advanceBuildCommitment(
  state: BuildCommitmentState,
  actor: BuildPriorityActor,
  candidates: readonly BuildPriorityCandidate[],
  radius: number,
  deltaSeconds: number,
  commitmentSeconds: number,
): BuildCommitmentState {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
    throw new RangeError('deltaSeconds must be finite and non-negative');
  }
  if (!Number.isFinite(commitmentSeconds) || commitmentSeconds <= 0) {
    throw new RangeError('commitmentSeconds must be finite and positive');
  }
  const nearby = findNearbyBuildSite(actor, candidates, radius);
  const nearbySiteId = nearby?.state.id ?? null;
  const enteredNewSite = nearbySiteId !== null && nearbySiteId !== state.nearbySiteId;
  const remainingSeconds = Math.max(0, state.remainingSeconds - deltaSeconds);
  if (remainingSeconds > 0) {
    return {
      ...state,
      remainingSeconds,
      nearbySiteId,
      commitmentStarted: false,
    };
  }
  if (enteredNewSite && nearby !== null) {
    return {
      defaultPriority: state.defaultPriority,
      preferred: nearby.state.buildingType,
      remainingSeconds: commitmentSeconds,
      activeSiteId: nearby.state.id,
      nearbySiteId,
      commitmentStarted: true,
    };
  }
  return {
    defaultPriority: state.defaultPriority,
    preferred: state.defaultPriority,
    remainingSeconds: 0,
    activeSiteId: null,
    nearbySiteId,
    commitmentStarted: false,
  };
}

export function sortBuildSitesByPriority<T extends BuildSiteState>(
  sites: readonly T[],
  preferred: BuildingType,
): T[] {
  return sites
    .map((site, index) => ({ site, index }))
    .sort((left, right) => {
      const leftRank = left.site.buildingType === preferred && left.site.phase !== 'complete' ? 0 : 1;
      const rightRank = right.site.buildingType === preferred && right.site.phase !== 'complete' ? 0 : 1;
      return leftRank - rightRank || left.index - right.index;
    })
    .map(({ site }) => site);
}
