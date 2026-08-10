import { describe, expect, it } from 'vitest';

import { deriveActiveSkillProfile } from '../../assets/scripts/domain/AbilityRules';
import { applyGrowthChoice, createGrowthState, rollUpgradeChoices, type GrowthRoute } from '../../assets/scripts/domain/GrowthRules';

function stateFor(route: GrowthRoute, level: number) {
  let state = createGrowthState();
  for (let nextLevel = 1; nextLevel <= level; nextLevel += 1) {
    const choice = rollUpgradeChoices(nextLevel, state).find((candidate) => candidate.route === route) ?? {
      route,
      nextLevel,
      visualDelta: { route, level: nextLevel },
    };
    state = applyGrowthChoice(state, choice);
  }
  return state;
}

describe('active ability rules', () => {
  it('keeps the route skill locked until the first growth choice', () => {
    expect(deriveActiveSkillProfile(createGrowthState())).toBeNull();
  });

  it('turns each main route into a distinct low-input battlefield promise', () => {
    expect(deriveActiveSkillProfile(stateFor('equipment', 2))).toMatchObject({
      kind: 'cleave',
      targetCount: 2,
    });
    expect(deriveActiveSkillProfile(stateFor('body', 2))).toMatchObject({
      kind: 'shockwave',
      selfHeal: 22,
    });
    expect(deriveActiveSkillProfile(stateFor('army', 2))).toMatchObject({
      kind: 'volley',
      targetCount: 4,
    });
    expect(deriveActiveSkillProfile(stateFor('economy', 2))).toMatchObject({
      kind: 'quickStrike',
      cooldownSeconds: 5,
    });
    expect(deriveActiveSkillProfile(stateFor('territory', 2))).toMatchObject({
      kind: 'ward',
      coreRepair: 40,
    });
  });
});
