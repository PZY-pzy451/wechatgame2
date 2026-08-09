import { describe, expect, it } from 'vitest';

import {
  applyGrowthDamageReduction,
  calculateSquadDamage,
  repairCore,
  selectCleaveTargets,
} from '../../assets/scripts/domain/GrowthCombatRules';

describe('GrowthCombatRules', () => {
  it('selects only the nearest deterministic cleave targets inside attack range', () => {
    const targets = selectCleaveTargets(
      { x: 0, y: 0 },
      [
        { id: 'far', position: { x: 90, y: 0 }, active: true },
        { id: 'same-b', position: { x: 30, y: 0 }, active: true },
        { id: 'same-a', position: { x: 0, y: 30 }, active: true },
        { id: 'defeated', position: { x: 5, y: 0 }, active: false },
        { id: 'outside', position: { x: 101, y: 0 }, active: true },
      ],
      100,
      2,
    );

    expect(targets.map((target) => target.id)).toEqual(['same-a', 'same-b']);
  });

  it('applies body and territory mitigation without allowing invalid reduction values', () => {
    expect(applyGrowthDamageReduction(100, 0.15)).toBe(85);
    expect(applyGrowthDamageReduction(100, 2)).toBe(0);
    expect(() => applyGrowthDamageReduction(100, -0.1)).toThrow(RangeError);
  });

  it('turns army growth into continuous squad damage with elite specialization', () => {
    expect(calculateSquadDamage(12, 1.35, 'melee', 0.5)).toBe(6);
    expect(calculateSquadDamage(12, 1.35, 'elite', 0.5)).toBeCloseTo(8.1);
    expect(calculateSquadDamage(12, 1.35, 'boss', 0.5)).toBeCloseTo(8.1);
  });

  it('repairs a damaged core only while it is safe and never exceeds maximum HP', () => {
    expect(repairCore(500, 600, 2, 5, false)).toBe(510);
    expect(repairCore(599, 600, 2, 5, false)).toBe(600);
    expect(repairCore(500, 600, 2, 5, true)).toBe(500);
  });
});
