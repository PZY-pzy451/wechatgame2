import { describe, expect, it } from 'vitest';

import {
  claimCenterObjective,
  createFinalCollapse,
  getBuildingDamageMultiplier,
  resolveFinalWinner,
} from '../../assets/scripts/battle/FinalCollapse';

describe('FinalCollapse', () => {
  it('stops resource respawns, removes protection, and activates the center objective', () => {
    expect(createFinalCollapse(['blue', 'red'])).toEqual({
      active: true,
      resourceRespawnsEnabled: false,
      coreProtectionEnabled: false,
      centerObjectiveActive: true,
      centerObjectiveOwnerId: null,
      survivingCoreIds: ['blue', 'red'],
    });
  });

  it('grants exactly 25 percent building damage to the center owner', () => {
    const state = claimCenterObjective(createFinalCollapse(['blue', 'red']), 'blue');

    expect(getBuildingDamageMultiplier(state, 'blue')).toBe(1.25);
    expect(getBuildingDamageMultiplier(state, 'red')).toBe(1);
  });

  it('ends only when exactly one core remains', () => {
    expect(resolveFinalWinner(createFinalCollapse(['blue', 'red']))).toBeNull();
    expect(resolveFinalWinner(createFinalCollapse(['blue']))).toBe('blue');
    expect(resolveFinalWinner(createFinalCollapse([]))).toBeNull();
  });

  it('rejects an eliminated player attempting to claim the objective', () => {
    expect(() => claimCenterObjective(createFinalCollapse(['blue']), 'red')).toThrow(Error);
  });
});
