import { describe, expect, it } from 'vitest';

import { planMonsterSpawnPosition } from '../../assets/scripts/domain/MonsterSpawnPlanner';

describe('MonsterSpawnPlanner', () => {
  it('keeps oversized north/south bosses fully inside the visible play lane', () => {
    const north = planMonsterSpawnPosition('north', 'boss', 0, 1);
    const south = planMonsterSpawnPosition('south', 'boss', 0, 1);

    expect(north).toEqual({ x: 0, y: 80 });
    expect(south).toEqual({ x: 0, y: -80 });
  });

  it('keeps east/west bosses inside the visible lane and away from bottom controls', () => {
    const east = planMonsterSpawnPosition('east', 'boss', 0, 1);
    const west = planMonsterSpawnPosition('west', 'boss', 0, 1);

    expect(east).toEqual({ x: 430, y: 0 });
    expect(west).toEqual({ x: -430, y: 0 });
  });

  it('preserves established edge formations for normal monsters', () => {
    expect(planMonsterSpawnPosition('north', 'melee', 1, 3)).toEqual({ x: 0, y: 285 });
    expect(planMonsterSpawnPosition('south', 'ranged', 0, 2)).toEqual({ x: -9, y: -300 });
    expect(planMonsterSpawnPosition('east', 'siege', 1, 3)).toEqual({ x: 610, y: 0 });
    expect(planMonsterSpawnPosition('west', 'elite', 2, 3)).toEqual({ x: -610, y: 18 });
  });
});
