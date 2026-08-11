import { describe, expect, it } from 'vitest';

import {
  applyGrowthChoice,
  createGrowthState,
  ensureGrowthRouteOffered,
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

  it('always offers the unfinished main route after the first commitment', () => {
    const committed = applyGrowthChoice(createGrowthState(), choiceFor('equipment'));

    expect(committed.mainRoute).toBe('equipment');
    for (const seed of [1, 9, 77, 20260809]) {
      expect(rollUpgradeChoices(seed, committed).map((choice) => choice.route)).toContain('equipment');
    }
  });

  it('injects a diagnostic fixed route without dropping the unfinished main route', () => {
    const committed = applyGrowthChoice(createGrowthState(), choiceFor('equipment'));
    const natural = rollUpgradeChoices(1, committed);
    const forced = ensureGrowthRouteOffered(committed, natural, 'territory');

    expect(forced).toHaveLength(3);
    expect(forced.map(({ route }) => route)).toContain('equipment');
    expect(forced.map(({ route }) => route)).toContain('territory');
    expect(new Set(forced.map(({ route }) => route)).size).toBe(3);
  });
});

describe('applyGrowthChoice', () => {
  it('changes hero silhouette scale at body milestones', () => {
    let state = createGrowthState();
    state = applyGrowthChoice(state, choiceFor('body', state));
    state = applyGrowthChoice(state, choiceFor('body', state));
    state = applyGrowthChoice(state, choiceFor('body', state));

    expect(state.levels.body).toBe(3);
    expect(state.heroScale).toBe(1.55);
    expect(state.maxHpMultiplier).toBe(1.25);
    expect(state.damageReduction).toBe(0.15);
    expect(state.shockwaveRadius).toBe(42);
    expect(state.lastVisualDelta).toMatchObject({ route: 'body', level: 3, heroScale: 1.55 });
  });

  it('turns army tiers into aggregate combat power and visible formations', () => {
    let state = createGrowthState();
    state = applyGrowthChoice(state, choiceFor('army', state));
    expect(state).toMatchObject({ armyCap: 6, squadDamagePerSecond: 6 });
    state = applyGrowthChoice(state, choiceFor('army', state));
    expect(state).toMatchObject({ armyCap: 12, squadDamagePerSecond: 12 });
    state = applyGrowthChoice(state, choiceFor('army', state));

    expect(state).toMatchObject({ armyCap: 20, squadDamagePerSecond: 20, squadEliteMultiplier: 1.35 });
    expect(state.lastVisualDelta).toMatchObject({ route: 'army', squadVisualCount: 20 });
  });

  it('expands territory and unlocks real defense, construction, and repair tiers', () => {
    let state = createGrowthState();
    state = applyGrowthChoice(state, choiceFor('territory', state));
    state = applyGrowthChoice(state, choiceFor('territory', state));
    state = applyGrowthChoice(state, choiceFor('territory', state));

    expect(state.territoryRadius).toBe(290);
    expect(state.buildSlots).toBe(3);
    expect(state.coreDamageReduction).toBe(0.18);
    expect(state.coreRepairPerSecond).toBe(2);
    expect(state.lastVisualDelta).toMatchObject({ route: 'territory', baseTier: 3, buildSlots: 3 });
  });

  it('makes equipment cleave and range, and economy capacity and transfer, explicit', () => {
    let equipment = createGrowthState();
    equipment = applyGrowthChoice(equipment, choiceFor('equipment', equipment));
    equipment = applyGrowthChoice(equipment, choiceFor('equipment', equipment));
    equipment = applyGrowthChoice(equipment, choiceFor('equipment', equipment));
    expect(equipment.cleaveTargets).toBe(2);
    expect(equipment.attackRangeMultiplier).toBe(1.15);
    expect(equipment.weaponTier).toBe(4);

    let economy = createGrowthState();
    economy = applyGrowthChoice(economy, choiceFor('economy', economy));
    economy = applyGrowthChoice(economy, choiceFor('economy', economy));
    economy = applyGrowthChoice(economy, choiceFor('economy', economy));
    expect(economy).toMatchObject({
      gatherMultiplier: 1.6,
      carryCapacity: 180,
      resourceCartTier: 2,
      defeatDropRate: 0.2,
      buildTransferMultiplier: 1.5,
    });
  });

  it('rejects a stale choice instead of applying one level twice', () => {
    const initial = createGrowthState();
    const equipment = choiceFor('equipment', initial);
    const upgraded = applyGrowthChoice(initial, equipment);
    expect(() => applyGrowthChoice(upgraded, equipment)).toThrow(Error);
  });

  it('rejects a fourth tier because a four-wave duel must reach the final silhouette', () => {
    let state = createGrowthState();
    for (let level = 0; level < 3; level += 1) {
      state = applyGrowthChoice(state, choiceFor('equipment', state));
    }
    expect(() => applyGrowthChoice(state, {
      route: 'equipment',
      nextLevel: 4,
      visualDelta: { route: 'equipment', level: 4 },
    })).toThrow(Error);
  });
});
