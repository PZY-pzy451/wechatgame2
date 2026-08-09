import { describe, expect, it } from 'vitest';

import {
  deriveBuildingEffects,
  selectActiveBuildSites,
} from '../../assets/scripts/domain/BuildingEffectRules';
import { createBuildSite, type BuildSiteState } from '../../assets/scripts/domain/BuildRules';

function site(id: string, buildingType: BuildSiteState['buildingType'], level: number): BuildSiteState {
  const initial = createBuildSite({
    id,
    buildingType,
    cost: { material: 10, soul: 0 },
    buildSeconds: 2,
  });
  return level <= 0
    ? initial
    : { ...initial, phase: 'complete', level, effectUnlockCount: level };
}

describe('BuildingEffectRules', () => {
  it('selects incomplete sites up to the visualized construction-slot limit', () => {
    const sites = [
      site('tower', 'tower', 0),
      site('barracks', 'barracks', 0),
      site('marker', 'territoryMarker', 0),
    ];

    expect(selectActiveBuildSites(sites, 2).map((candidate) => candidate.id))
      .toEqual(['tower', 'barracks']);
    expect(selectActiveBuildSites(sites, 3).map((candidate) => candidate.id))
      .toEqual(['tower', 'barracks', 'marker']);
  });

  it('turns every completed building silhouette into a distinct live effect', () => {
    expect(deriveBuildingEffects([
      site('tower', 'tower', 2),
      site('barracks', 'barracks', 2),
      site('marker', 'territoryMarker', 2),
    ])).toEqual({
      towerDamagePerSecond: 16,
      squadDamagePerSecond: 8,
      squadVisualMembers: 8,
      coreDamageReduction: 0.14,
    });
  });

  it('ignores unfinished silhouettes and caps marker mitigation below immunity', () => {
    expect(deriveBuildingEffects([
      site('tower', 'tower', 0),
      site('marker-a', 'territoryMarker', 3),
      site('marker-b', 'territoryMarker', 3),
    ])).toMatchObject({
      towerDamagePerSecond: 0,
      coreDamageReduction: 0.35,
    });
  });
});
