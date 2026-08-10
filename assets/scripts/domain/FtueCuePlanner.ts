import type { BuildingType } from './BuildRules';
import type { ResourceType } from './ResourceRules';

export interface FtuePoint {
  readonly x: number;
  readonly y: number;
}

export interface FtueCueInput {
  readonly elapsedSeconds: number;
  readonly player: {
    readonly position: FtuePoint;
    readonly homePosition: FtuePoint;
    readonly carriedMaterial: number;
    readonly carriedSoul: number;
    readonly preferredBuildingType?: BuildingType;
  };
  readonly milestones: {
    readonly firstCollectSeconds: number | null;
    readonly firstDepositSeconds: number | null;
    readonly firstBuildCompleteSeconds: number | null;
  };
  readonly resources: readonly {
    readonly id: string;
    readonly type: ResourceType;
    readonly sourceKind: 'world' | 'defeat-drop';
    readonly remaining: number;
    readonly position: FtuePoint;
  }[];
  readonly buildings: readonly {
    readonly id: string;
    readonly buildingType: BuildingType;
    readonly teamId: string;
    readonly level: number;
    readonly position: FtuePoint;
  }[];
}

export interface FtueCue {
  readonly stage: 'resource' | 'home' | 'building';
  readonly targetId: string;
  readonly target: FtuePoint;
}

function distanceSquared(left: FtuePoint, right: FtuePoint): number {
  const dx = left.x - right.x;
  const dy = left.y - right.y;
  return dx * dx + dy * dy;
}

function nearestByPosition<T extends { readonly id: string; readonly position: FtuePoint }>(
  candidates: readonly T[],
  origin: FtuePoint,
): T | undefined {
  return [...candidates].sort((left, right) =>
    distanceSquared(left.position, origin) - distanceSquared(right.position, origin)
    || left.id.localeCompare(right.id)
  )[0];
}

export function planFtueCue(input: FtueCueInput): FtueCue | null {
  if (
    input.elapsedSeconds > 45
    || input.milestones.firstBuildCompleteSeconds !== null
  ) return null;

  const carried = Math.max(0, input.player.carriedMaterial) + Math.max(0, input.player.carriedSoul);
  if (input.milestones.firstDepositSeconds === null && carried > 0) {
    return {
      stage: 'home',
      targetId: 'blue-home',
      target: { ...input.player.homePosition },
    };
  }

  if (input.milestones.firstDepositSeconds === null) {
    const resource = nearestByPosition(
      input.resources.filter((candidate) =>
        candidate.sourceKind === 'world'
        && candidate.type === 'material'
        && candidate.remaining > 0
      ),
      input.player.position,
    );
    return resource === undefined
      ? null
      : { stage: 'resource', targetId: resource.id, target: { ...resource.position } };
  }

  const ownSites = input.buildings.filter((site) => site.teamId === 'blue' && site.level <= 0);
  const preferredSites = input.player.preferredBuildingType === undefined
    ? ownSites
    : ownSites.filter((site) => site.buildingType === input.player.preferredBuildingType);
  const building = nearestByPosition(
    preferredSites.length > 0 ? preferredSites : ownSites,
    input.player.position,
  );
  return building === undefined
    ? null
    : { stage: 'building', targetId: building.id, target: { ...building.position } };
}
