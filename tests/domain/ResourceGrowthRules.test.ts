import { describe, expect, it } from 'vitest';

import {
  contributionProgress,
  createResourceContributionState,
  heroFormStats,
  recordResourceDeposit,
} from '../../assets/scripts/domain/ResourceGrowthRules';

describe('resource-driven hero growth', () => {
  it('starts visibly weak before the player deposits anything', () => {
    expect(createResourceContributionState()).toEqual({
      depositedMaterial: 0,
      depositedSoul: 0,
      contribution: 0,
      formStage: 0,
    });
    expect(heroFormStats(0)).toEqual({ damageMultiplier: 0.9, maxHpMultiplier: 0.9, visualScale: 0.9 });
  });

  it('turns 120 deposited material into the first repaired form', () => {
    const result = recordResourceDeposit(createResourceContributionState(), 'material', 120);

    expect(result).toEqual({
      depositedMaterial: 120,
      depositedSoul: 0,
      contribution: 120,
      formStage: 1,
    });
    expect(heroFormStats(result.formStage)).toEqual({
      damageMultiplier: 1.05,
      maxHpMultiplier: 0.97,
      visualScale: 0.97,
    });
  });

  it('values soul at twice material and crosses multiple form thresholds deterministically', () => {
    const result = recordResourceDeposit(createResourceContributionState(), 'soul', 360);

    expect(result).toEqual({
      depositedMaterial: 0,
      depositedSoul: 360,
      contribution: 720,
      formStage: 3,
    });
    expect(heroFormStats(result.formStage)).toEqual({
      damageMultiplier: 1.18,
      maxHpMultiplier: 1.12,
      visualScale: 1.18,
    });
  });

  it('exposes progress to the next visible transformation', () => {
    const state = recordResourceDeposit(createResourceContributionState(), 'material', 240);

    expect(contributionProgress(state)).toEqual({
      currentThreshold: 120,
      nextThreshold: 360,
      ratio: 0.5,
      remaining: 120,
    });
    expect(contributionProgress(recordResourceDeposit(state, 'soul', 240))).toEqual({
      currentThreshold: 720,
      nextThreshold: null,
      ratio: 1,
      remaining: 0,
    });
  });

  it('rejects invalid deposits instead of corrupting progression state', () => {
    expect(() => recordResourceDeposit(createResourceContributionState(), 'material', -1)).toThrow(RangeError);
    expect(() => recordResourceDeposit(createResourceContributionState(), 'soul', Number.NaN)).toThrow(RangeError);
  });
});
