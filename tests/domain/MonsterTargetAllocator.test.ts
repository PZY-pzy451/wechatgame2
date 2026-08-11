import { describe, expect, it } from 'vitest';

import { allocateMonsterTarget } from '../../assets/scripts/domain/MonsterTargetAllocator';

const teams = ['blue', 'red', 'amber', 'violet'] as const;

describe('MonsterTargetAllocator', () => {
  it('distributes a whole wave across active teams with at most one target of difference', () => {
    const counts = Object.fromEntries(teams.map((teamId) => [teamId, 0])) as Record<(typeof teams)[number], number>;

    for (let ordinal = 0; ordinal < 31; ordinal += 1) {
      counts[allocateMonsterTarget(17, ordinal, teams)] += 1;
    }

    expect(Math.max(...Object.values(counts)) - Math.min(...Object.values(counts))).toBeLessThanOrEqual(1);
  });

  it('rotates a single monster target by seed instead of always selecting the first team', () => {
    expect(teams.map((_, seed) => allocateMonsterTarget(seed, 0, teams))).toEqual(teams);
  });

  it('rejects an empty active-team list and invalid ordinals', () => {
    expect(() => allocateMonsterTarget(1, 0, [])).toThrow(RangeError);
    expect(() => allocateMonsterTarget(1, -1, teams)).toThrow(RangeError);
    expect(() => allocateMonsterTarget(1, 0.5, teams)).toThrow(RangeError);
  });
});
