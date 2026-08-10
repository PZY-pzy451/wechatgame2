import { describe, expect, it } from 'vitest';
import { deriveRiskIndicator } from '../../assets/scripts/domain/RiskIndicator';

const BASE = {
  carriedAmount: 40,
  capacity: 100,
  distanceToHome: 538,
  remainingSeconds: 30,
  moveSpeed: 215,
  depositRadius: 108,
  dropRate: 0.35,
  safetySeconds: 1.5,
};

describe('deriveRiskIndicator', () => {
  it('reports an empty bag without inventing loss', () => {
    expect(deriveRiskIndicator({ ...BASE, carriedAmount: 0 })).toEqual({
      droppedAmount: 0,
      returnSeconds: 2,
      severity: 'empty',
    });
  });

  it('clamps return time to zero inside the deposit radius', () => {
    expect(deriveRiskIndicator({ ...BASE, distanceToHome: 80 })).toMatchObject({
      droppedAmount: 14,
      returnSeconds: 0,
      severity: 'safe',
    });
  });

  it('distinguishes safe, capacity caution, timing caution and timing danger', () => {
    expect(deriveRiskIndicator(BASE).severity).toBe('safe');
    expect(deriveRiskIndicator({ ...BASE, carriedAmount: 75 }).severity).toBe('caution');
    expect(deriveRiskIndicator({ ...BASE, remainingSeconds: 7 }).severity).toBe('caution');
    expect(deriveRiskIndicator({ ...BASE, remainingSeconds: 3.4 }).severity).toBe('danger');
  });
});
