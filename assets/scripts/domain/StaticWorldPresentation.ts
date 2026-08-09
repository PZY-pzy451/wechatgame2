import type { BuildingType, BuildPhase } from './BuildRules';
import { depletionTier } from './ResourcePresentationState';
import type { ResourceType } from './ResourceRules';

export type FactionId = 'blue' | 'red' | 'amber' | 'violet';

export interface StaticVisualSelection {
  readonly assetId: string;
  readonly frameIndex: number;
}

export function resourceStaticVisual(resource: {
  readonly type: ResourceType;
  readonly remaining: number;
  readonly maxAmount: number;
}): StaticVisualSelection {
  const tier = depletionTier(resource.remaining, resource.maxAmount);
  const frameIndex = tier === 'full' ? 0 : tier === 'medium' ? 1 : tier === 'low' ? 2 : 3;
  return {
    assetId: resource.type === 'material' ? 'RES-MATERIAL-001' : 'RES-SOUL-001',
    frameIndex,
  };
}

export function buildingStaticVisual(building: {
  readonly buildingType: BuildingType;
  readonly phase: BuildPhase;
  readonly level: number;
}): StaticVisualSelection {
  if (building.level <= 0) {
    return {
      assetId: 'BLD-SITE-001',
      frameIndex: buildingTypeIndex(building.buildingType),
    };
  }
  return {
    assetId: building.buildingType === 'tower'
      ? 'BLD-TOWER-001'
      : building.buildingType === 'barracks'
        ? 'BLD-BARRACKS-001'
        : 'BLD-MARKER-001',
    frameIndex: Math.max(0, Math.min(2, building.level - 1)),
  };
}

export function basepadFrameIndex(teamId: FactionId): number {
  switch (teamId) {
    case 'blue': return 0;
    case 'red': return 1;
    case 'amber': return 2;
    case 'violet': return 3;
  }
}

export function coreFrameIndex(baseTier: number): number {
  return Math.max(0, Math.min(2, Math.floor(baseTier) - 1));
}

function buildingTypeIndex(buildingType: BuildingType): number {
  switch (buildingType) {
    case 'tower': return 0;
    case 'barracks': return 1;
    case 'territoryMarker': return 2;
  }
}
