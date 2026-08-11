import { describe, expect, it } from 'vitest';

import { automaticBuildingLevelCap } from '../../assets/scripts/domain/AutomaticBuildingUpgradeRules';

describe('automaticBuildingLevelCap', () => {
  it('unlocks a visible building tier from match progress for every growth route', () => {
    expect(automaticBuildingLevelCap(1, 1)).toBe(1);
    expect(automaticBuildingLevelCap(2, 1)).toBe(2);
    expect(automaticBuildingLevelCap(3, 1)).toBe(2);
    expect(automaticBuildingLevelCap(4, 1)).toBe(3);
  });

  it('lets territory specialization unlock the same silhouette earlier without gating others', () => {
    expect(automaticBuildingLevelCap(1, 2)).toBe(2);
    expect(automaticBuildingLevelCap(2, 3)).toBe(3);
    expect(automaticBuildingLevelCap(7, 3)).toBe(3);
  });

  it('rejects invalid wave and base tiers', () => {
    expect(() => automaticBuildingLevelCap(0, 1)).toThrow(RangeError);
    expect(() => automaticBuildingLevelCap(1, 4)).toThrow(RangeError);
  });
});
