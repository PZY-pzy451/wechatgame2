import { describe, expect, it } from 'vitest';
import {
  selectNearbyBuildPriority,
  sortBuildSitesByPriority,
} from '../../assets/scripts/domain/BuildPriority';
import { createBuildSite, type BuildingType } from '../../assets/scripts/domain/BuildRules';

function site(
  id: string,
  teamId: 'blue' | 'red',
  buildingType: BuildingType,
  x: number,
  y: number,
) {
  return {
    teamId,
    position: { x, y },
    state: createBuildSite({
      id,
      buildingType,
      cost: { material: 10, soul: 0 },
      buildSeconds: 1,
    }),
  };
}

describe('BuildPriority', () => {
  it('selects the nearest own site within the radius and ignores enemy sites', () => {
    const candidates = [
      site('enemy-barracks', 'red', 'barracks', 4, 0),
      site('own-barracks', 'blue', 'barracks', 40, 0),
      site('own-territory', 'blue', 'territoryMarker', 55, 0),
    ];
    expect(selectNearbyBuildPriority(
      { teamId: 'blue', position: { x: 0, y: 0 } },
      candidates,
      62,
      'tower',
    )).toBe('barracks');
  });

  it('preserves the current preference when every own site is outside the radius', () => {
    expect(selectNearbyBuildPriority(
      { teamId: 'blue', position: { x: 0, y: 0 } },
      [site('own-barracks', 'blue', 'barracks', 63, 0)],
      62,
      'tower',
    )).toBe('tower');
  });

  it('puts the preferred unfinished site first without dropping or mutating sites', () => {
    const tower = site('tower', 'blue', 'tower', 0, 0).state;
    const barracks = site('barracks', 'blue', 'barracks', 0, 0).state;
    const territory = site('territory', 'blue', 'territoryMarker', 0, 0).state;
    const original = [tower, barracks, territory];
    const sorted = sortBuildSitesByPriority(original, 'barracks');

    expect(sorted.map((candidate) => candidate.id)).toEqual(['barracks', 'tower', 'territory']);
    expect(sorted).toHaveLength(original.length);
    expect(original.map((candidate) => candidate.id)).toEqual(['tower', 'barracks', 'territory']);
  });
});
