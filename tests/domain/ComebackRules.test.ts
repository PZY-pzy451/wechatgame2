import { describe, expect, it } from 'vitest';
import { deriveCatchupState, type CatchupContender } from '../../assets/scripts/domain/ComebackRules';

function contender(
  teamId: string,
  progressLevel: number,
  coreRatio: number,
  eliminated = false,
): CatchupContender {
  return {
    teamId,
    growthLevels: progressLevel,
    completedBuildingLevels: 0,
    coreHp: coreRatio * 600,
    maxCoreHp: 600,
    eliminated,
  };
}

describe('deriveCatchupState', () => {
  it('does not activate for one contender or tied contenders', () => {
    expect(deriveCatchupState([contender('blue', 0, 1)], 'blue')).toEqual({
      active: false,
      gatherMultiplier: 1,
      reason: null,
    });
    expect(deriveCatchupState([
      contender('blue', 2, 0.8),
      contender('red', 2, 0.8),
    ], 'blue').active).toBe(false);
  });

  it('activates at a two-level growth plus building deficit', () => {
    const state = deriveCatchupState([
      contender('blue', 1, 1),
      { ...contender('red', 2, 1), completedBuildingLevels: 1 },
    ], 'blue');
    expect(state).toEqual({ active: true, gatherMultiplier: 1.15, reason: 'growth' });
  });

  it('activates at an exact thirty-point core-ratio deficit', () => {
    expect(deriveCatchupState([
      contender('blue', 2, 0.6),
      contender('red', 2, 0.9),
    ], 'blue')).toEqual({ active: true, gatherMultiplier: 1.15, reason: 'core' });
  });

  it('ignores eliminated leaders and never boosts an eliminated contender', () => {
    const contenders = [
      contender('blue', 1, 0.8),
      contender('red', 5, 1, true),
      contender('amber', 1, 0.8),
    ];
    expect(deriveCatchupState(contenders, 'blue').active).toBe(false);
    expect(deriveCatchupState(contenders, 'red').active).toBe(false);
  });

  it('reports both causes but keeps the multiplier bounded to 1.15', () => {
    expect(deriveCatchupState([
      contender('blue', 0, 0.5),
      contender('red', 4, 1),
    ], 'blue')).toEqual({
      active: true,
      gatherMultiplier: 1.15,
      reason: 'growth-and-core',
    });
  });
});
