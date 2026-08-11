import { describe, expect, it } from 'vitest';

import {
  growthChoiceSecondsForWave,
  orderGrowthChoicesForPresentation,
  selectGrowthTimeoutChoice,
  shouldRevealGrowthTimeout,
} from '../../assets/scripts/domain/GrowthDecisionRules';
import type { GrowthChoice, GrowthRoute } from '../../assets/scripts/domain/GrowthRules';

function choice(route: GrowthRoute): GrowthChoice {
  return { route, nextLevel: 1, visualDelta: { route, level: 1 } };
}

const choices = [choice('equipment'), choice('body'), choice('army')];

describe('GrowthDecisionRules', () => {
  it('gives the first permanent commitment twelve seconds and later choices eight', () => {
    expect(growthChoiceSecondsForWave(1)).toBe(12);
    expect(growthChoiceSecondsForWave(2)).toBe(8);
    expect(growthChoiceSecondsForWave(7, 0.5)).toBe(4);
  });

  it('rotates card positions deterministically without changing the offered routes', () => {
    const first = orderGrowthChoicesForPresentation(choices, 0);
    const shifted = orderGrowthChoicesForPresentation(choices, 1);

    expect(first.map(({ route }) => route)).toEqual(['equipment', 'body', 'army']);
    expect(shifted.map(({ route }) => route)).toEqual(['body', 'army', 'equipment']);
    expect(new Set(shifted.map(({ route }) => route))).toEqual(
      new Set(choices.map(({ route }) => route)),
    );
    expect(shifted).not.toBe(choices);
  });

  it('uses the visible middle card as timeout fallback instead of silently using the first', () => {
    expect(selectGrowthTimeoutChoice(choices)?.route).toBe('body');
    expect(selectGrowthTimeoutChoice([choice('territory')])?.route).toBe('territory');
    expect(selectGrowthTimeoutChoice([])).toBeNull();
  });

  it('reveals the timeout landing only during the final two seconds', () => {
    expect(shouldRevealGrowthTimeout(2.01, 2)).toBe(false);
    expect(shouldRevealGrowthTimeout(2, 2)).toBe(true);
    expect(shouldRevealGrowthTimeout(0.1, 2)).toBe(true);
  });
});
