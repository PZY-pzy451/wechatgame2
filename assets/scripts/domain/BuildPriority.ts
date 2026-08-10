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
  if (!Number.isFinite(radius) || radius < 0) return current;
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
  return nearest?.state.buildingType ?? current;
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
