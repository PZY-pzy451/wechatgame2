import { describe, expect, it } from 'vitest';

import {
  applyGrowthChoice,
  createGrowthState,
  rollUpgradeChoices,
  type GrowthChoice,
} from '../../assets/scripts/domain/GrowthRules';

const choiceFor = (route: GrowthChoice['route'], state = createGrowthState()): GrowthChoice => {
  const choice = rollUpgradeChoices(12345, state).find((candidate) => candidate.route === route);
  if (choice) return choice;
  return {
    route,
    nextLevel: state.levels[route] + 1,
    visualDelta: { route, level: state.levels[route] + 1 },
  };
};

describe('rollUpgradeChoices', () => {
  it('returns exactly three deterministic choices with no duplicate route', () => {
    const state = createGrowthState();
    const first = rollUpgradeChoices(20260809, state);
    const second = rollUpgradeChoices(20260809, state);

    expect(first).toEqual(second);
    expect(first).toHaveLength(3);
    expect(new Set(first.map((choice) => choice.route)).size).toBe(3);
  });
});

describe('applyGrowthChoice', () => {
  it('changes hero silhouette scale at body milestones', () => {
    let state = createGrowthState();
    state = applyGrowthChoice(state, choiceFor('body', state));
    state = applyGrowthChoice(state, choiceFor('body', state));
    state = applyGrowthChoice(state, choiceFor('body', state));

    expect(state.levels.body).toBe(3);
    expect(state.heroScale).toBe(1.25);
    expect(state.lastVisualDelta).toMatchObject({ route: 'body', level: 3, heroScale: 1.25 });
  });

  it('increases army capacity and exposes the visual member target', () => {
    const state = applyGrowthChoice(createGrowthState(), choiceFor('army'));
    expect(state.armyCap).toBe(4);
    expect(state.lastVisualDelta).toMatchObject({ route: 'army', squadVisualCount: 6 });
  });

  it('expands territory, unlocks a slot at its milestone, and changes base tier', () => {
    let state = createGrowthState();
    state = applyGrowthChoice(state, choiceFor('territory', state));
    state = applyGrowthChoice(state, choiceFor('territory', state));
    state = applyGrowthChoice(state, choiceFor('territory', state));

    expect(state.territoryRadius).toBeCloseTo(223.56, 5);
    expect(state.buildSlots).toBe(3);
    expect(state.lastVisualDelta).toMatchObject({ route: 'territory', baseTier: 2, buildSlots: 3 });
  });

  it('rejects a stale choice instead of applying one level twice', () => {
    const initial = createGrowthState();
    const equipment = choiceFor('equipment', initial);
    const upgraded = applyGrowthChoice(initial, equipment);
    expect(() => applyGrowthChoice(upgraded, equipment)).toThrow(Error);
  });
});

