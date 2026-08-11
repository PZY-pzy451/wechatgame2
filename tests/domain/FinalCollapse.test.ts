import { describe, expect, it } from 'vitest';

import {
  advanceCenterCapture,
  claimCenterObjective,
  createFinalCollapse,
  getBuildingDamageMultiplier,
  getFinalPressureMultiplier,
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
      centerCaptureTeamId: null,
      centerCaptureProgress: 0,
      survivingCoreIds: ['blue', 'red'],
    });
  });

  it('grants exactly 25 percent building damage to the center owner', () => {
    const state = claimCenterObjective(createFinalCollapse(['blue', 'red']), 'blue');

    expect(getBuildingDamageMultiplier(state, 'blue')).toBe(1.25);
    expect(getBuildingDamageMultiplier(state, 'red')).toBe(1);
  });

  it('turns an expired final countdown into visible sudden-death core pressure', () => {
    expect(getFinalPressureMultiplier(12)).toBe(1);
    expect(getFinalPressureMultiplier(0)).toBe(2);
  });

  it('ends only when exactly one core remains', () => {
    expect(resolveFinalWinner(createFinalCollapse(['blue', 'red']))).toBeNull();
    expect(resolveFinalWinner(createFinalCollapse(['blue']))).toBe('blue');
    expect(resolveFinalWinner(createFinalCollapse([]))).toBeNull();
  });

  it('rejects an eliminated player attempting to claim the objective', () => {
    expect(() => claimCenterObjective(createFinalCollapse(['blue']), 'red')).toThrow(Error);
  });

  it('requires a three-second uncontested hold and allows the objective to be reclaimed', () => {
    let state = createFinalCollapse(['blue', 'red']);
    state = advanceCenterCapture(state, ['blue'], 2.9);
    expect(state.centerObjectiveOwnerId).toBeNull();
    expect(state.centerCaptureProgress).toBeCloseTo(2.9 / 3);

    state = advanceCenterCapture(state, ['blue'], 0.1);
    expect(state.centerObjectiveOwnerId).toBe('blue');
    expect(state.centerCaptureProgress).toBe(0);

    state = advanceCenterCapture(state, ['red'], 3);
    expect(state.centerObjectiveOwnerId).toBe('red');
  });

  it('resets capture progress when multiple teams contest the center', () => {
    let state = advanceCenterCapture(createFinalCollapse(['blue', 'red']), ['blue'], 1.5);
    state = advanceCenterCapture(state, ['blue', 'red'], 0.1);

    expect(state.centerCaptureTeamId).toBeNull();
    expect(state.centerCaptureProgress).toBe(0);
  });
});
