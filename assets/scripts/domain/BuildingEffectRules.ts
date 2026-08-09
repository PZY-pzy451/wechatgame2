import type { BuildSiteState } from './BuildRules';

export interface BuildingEffects {
  readonly towerDamagePerSecond: number;
  readonly squadDamagePerSecond: number;
  readonly squadVisualMembers: number;
  readonly coreDamageReduction: number;
}

export function selectActiveBuildSites(
  sites: readonly BuildSiteState[],
  buildSlots: number,
): BuildSiteState[] {
  if (!Number.isInteger(buildSlots) || buildSlots < 1) {
    throw new RangeError(`buildSlots must be a positive integer; received ${buildSlots}`);
  }
  return sites.filter((site) => site.phase !== 'complete').slice(0, buildSlots);
}

export function deriveBuildingEffects(sites: readonly BuildSiteState[]): BuildingEffects {
  let towerDamagePerSecond = 0;
  let squadDamagePerSecond = 0;
  let squadVisualMembers = 0;
  let markerSurvivalMultiplier = 1;

  for (const site of sites) {
    if (site.phase !== 'complete' || site.level <= 0) continue;
    switch (site.buildingType) {
      case 'tower':
        towerDamagePerSecond += 8 * site.level;
        break;
      case 'barracks':
        squadDamagePerSecond += 4 * site.level;
        squadVisualMembers += 4 * site.level;
        break;
      case 'territoryMarker': {
        const markerReduction = [0, 0.08, 0.14, 0.2][Math.min(3, site.level)];
        markerSurvivalMultiplier *= 1 - markerReduction;
        break;
      }
    }
  }

  return {
    towerDamagePerSecond,
    squadDamagePerSecond,
    squadVisualMembers,
    coreDamageReduction: Math.min(0.35, 1 - markerSurvivalMultiplier),
  };
}
