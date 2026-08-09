import { describe, expect, it } from 'vitest';

import { MonsterBrain, type MonsterTarget } from '../../assets/scripts/ai/MonsterBrain';
import {
  createSpawnPlan,
  getThreatPreset,
} from '../../assets/scripts/battle/SpawnDirector';
import { createMatchRules } from '../../assets/scripts/domain/MatchRules';

describe('normalized threat waves', () => {
  it('starts with a readable melee-only threat', () => {
    expect(getThreatPreset(1)).toMatchObject({
      melee: 8,
      ranged: 0,
      siege: 0,
      elite: 0,
      boss: 0,
      multiDirection: false,
    });
  });

  it('changes composition and attack language instead of only increasing health', () => {
    expect(getThreatPreset(3).ranged).toBeGreaterThan(0);
    expect(getThreatPreset(5).siege).toBeGreaterThan(0);
    expect(getThreatPreset(4).elite).toBeGreaterThan(0);
  });

  it('splits threat level 6 across every cardinal assault direction', () => {
    const plan = createSpawnPlan(6, ['blue', 'red']);

    expect(plan.directions).toEqual(['north', 'east', 'south', 'west']);
    expect(new Set(plan.groups.map((group) => group.direction))).toEqual(
      new Set(['north', 'east', 'south', 'west']),
    );
    expect(plan.groups.reduce((sum, group) => sum + group.totalCount, 0)).toBe(43);
  });

  it('uses a unique oversized world-shaping boss presentation at threat 7', () => {
    const plan = createSpawnPlan(7, ['blue', 'red']);

    expect(plan.boss).toMatchObject({
      archetype: 'boss',
      visualScale: 3.4,
      attackPattern: 'world-quake',
      groundHazardRadius: 240,
    });
  });

  it('maps a 2-player four-wave match through threats 1/3/5/7', () => {
    expect(createMatchRules(2).threatLevels).toEqual([1, 3, 5, 7]);
  });
});

describe('MonsterBrain', () => {
  const targets: MonsterTarget[] = [
    { id: 'hero-near', kind: 'hero', distance: 30, eliminated: false },
    { id: 'wall-far', kind: 'wall', distance: 90, eliminated: false },
    { id: 'core', kind: 'core', distance: 120, eliminated: false },
    { id: 'gone', kind: 'hero', distance: 1, eliminated: true },
  ];

  it('lets ordinary beasts attack the nearest valid target', () => {
    expect(new MonsterBrain('melee').selectTarget(targets)?.id).toBe('hero-near');
  });

  it('makes siege beasts visibly purposeful by prioritizing structures', () => {
    expect(new MonsterBrain('siege').selectTarget(targets)?.id).toBe('wall-far');
  });

  it('reduces expensive decision frequency outside combat relevance range', () => {
    const brain = new MonsterBrain('melee');

    expect(brain.recommendedThinkInterval(180)).toBe(0.1);
    expect(brain.recommendedThinkInterval(181)).toBe(0.5);
  });

  it('gives ranged beasts readable retreat spacing instead of constant forward sliding', () => {
    const brain = new MonsterBrain('ranged');

    expect(brain.movementIntent(40, 105)).toEqual({
      mode: 'retreat',
      lateralWeight: 0,
    });
    expect(brain.movementIntent(80, 105)).toEqual({
      mode: 'hold',
      lateralWeight: 0,
    });
    expect(brain.movementIntent(140, 105)).toEqual({
      mode: 'advance',
      lateralWeight: 0,
    });
  });

  it('gives elites a flank component while siege beasts remain visibly direct', () => {
    expect(new MonsterBrain('elite').movementIntent(140, 48)).toEqual({
      mode: 'advance',
      lateralWeight: 0.35,
    });
    expect(new MonsterBrain('siege').movementIntent(140, 48)).toEqual({
      mode: 'advance',
      lateralWeight: 0,
    });
  });
});
