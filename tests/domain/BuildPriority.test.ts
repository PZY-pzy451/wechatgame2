import { describe, expect, it } from 'vitest';
import {
  advanceBuildCommitment,
  createBuildCommitmentState,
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
  it('turns entering a fixed site into one ten-second commitment, then restores default', () => {
    const candidates = [site('own-barracks', 'blue', 'barracks', 40, 0)];
    const initial = createBuildCommitmentState('tower');
    const entered = advanceBuildCommitment(
      initial,
      { teamId: 'blue', position: { x: 0, y: 0 } },
      candidates,
      62,
      0,
      10,
    );

    expect(entered).toMatchObject({
      preferred: 'barracks',
      remainingSeconds: 10,
      activeSiteId: 'own-barracks',
      nearbySiteId: 'own-barracks',
      commitmentStarted: true,
    });
    const left = advanceBuildCommitment(
      entered,
      { teamId: 'blue', position: { x: 200, y: 0 } },
      candidates,
      62,
      4,
      10,
    );
    expect(left).toMatchObject({ preferred: 'barracks', remainingSeconds: 6 });
    const expired = advanceBuildCommitment(
      left,
      { teamId: 'blue', position: { x: 200, y: 0 } },
      candidates,
      62,
      6,
      10,
    );
    expect(expired).toMatchObject({
      preferred: 'tower',
      remainingSeconds: 0,
      activeSiteId: null,
      commitmentStarted: false,
    });
  });

  it('does not continuously recommit while standing inside the same site', () => {
    const candidates = [site('own-barracks', 'blue', 'barracks', 40, 0)];
    const entered = advanceBuildCommitment(
      createBuildCommitmentState('tower'),
      { teamId: 'blue', position: { x: 0, y: 0 } },
      candidates,
      62,
      0,
      10,
    );
    const expiredInside = advanceBuildCommitment(
      entered,
      { teamId: 'blue', position: { x: 0, y: 0 } },
      candidates,
      62,
      10,
      10,
    );

    expect(expiredInside).toMatchObject({
      preferred: 'tower',
      remainingSeconds: 0,
      nearbySiteId: 'own-barracks',
      commitmentStarted: false,
    });
  });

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
