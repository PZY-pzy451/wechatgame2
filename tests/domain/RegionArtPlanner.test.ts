import { describe, expect, it } from 'vitest';

import {
  planRegionArt,
  planResourceEcology,
} from '../../assets/scripts/domain/RegionArtPlanner';

describe('planRegionArt', () => {
  it('separates homes, resources, the contested center and active threat gates', () => {
    const plan = planRegionArt({
      homes: [{ x: -480, y: -160 }, { x: 480, y: 160 }],
      resources: [{ x: -180, y: 40 }, { x: 180, y: -40 }],
      threatDirections: ['north', 'east'],
    });

    expect(plan.zones.map(({ kind }) => kind)).toEqual([
      'safe-home', 'safe-home', 'resource-ecosystem', 'resource-ecosystem', 'contested-center',
    ]);
    expect(plan.threatGates).toEqual([
      { direction: 'north', position: { x: 0, y: 310 }, rotationRadians: -Math.PI / 2 },
      { direction: 'east', position: { x: 570, y: 0 }, rotationRadians: Math.PI },
    ]);
  });
});

describe('planResourceEcology', () => {
  it.each([
    [100, 'full', 6, 0, 92],
    [50, 'medium', 4, 1, 68],
    [10, 'low', 2, 2, 43],
    [0, 'empty', 0, 4, 18],
  ] as const)(
    'maps remaining %i to a silhouette ecosystem',
    (remaining, tier, satelliteCount, crackCount, auraAlpha) => {
      expect(planResourceEcology(remaining, 100)).toEqual({
        tier,
        satelliteCount,
        crackCount,
        auraAlpha,
      });
    },
  );
});
