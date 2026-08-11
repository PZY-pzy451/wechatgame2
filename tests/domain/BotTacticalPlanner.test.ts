import { describe, expect, it } from 'vitest';

import { MatchPhase } from '../../assets/scripts/battle/MatchPhase';
import {
  chooseBotGrowthRoute,
  shouldBotActivateSkill,
  shouldBotRetreat,
} from '../../assets/scripts/domain/BotTacticalPlanner';
import type { GrowthChoice, GrowthLevels, GrowthRoute } from '../../assets/scripts/domain/GrowthRules';

const EMPTY_LEVELS: GrowthLevels = {
  equipment: 0,
  body: 0,
  army: 0,
  economy: 0,
  territory: 0,
};

function choice(route: GrowthRoute, nextLevel = 1): GrowthChoice {
  return {
    route,
    nextLevel,
    visualDelta: { route, level: nextLevel },
  };
}

describe('BotTacticalPlanner', () => {
  it('uses personality instead of candidate order when choosing a growth route', () => {
    const choices = [choice('body'), choice('economy'), choice('equipment')];

    const economy = chooseBotGrowthRoute({
      personality: 'economy',
      nextThreatLevel: 1,
      levels: EMPTY_LEVELS,
      mainRoute: null,
      choices,
    });
    const raider = chooseBotGrowthRoute({
      personality: 'raider',
      nextThreatLevel: 1,
      levels: EMPTY_LEVELS,
      mainRoute: null,
      choices,
    });

    expect(economy).toMatchObject({ route: 'economy', reasons: ['personality-economy'] });
    expect(raider).toMatchObject({ route: 'equipment', reasons: ['personality-raider'] });
  });

  it('answers a maximum threat with a defensive route and never invents a candidate', () => {
    const choices = [choice('economy'), choice('territory'), choice('body')];
    const decision = chooseBotGrowthRoute({
      personality: 'economy',
      nextThreatLevel: 7,
      levels: { ...EMPTY_LEVELS, economy: 1 },
      mainRoute: 'economy',
      choices,
    });

    expect(decision).toMatchObject({ route: 'territory' });
    expect(decision?.reasons).toContain('answer-boss');
    expect(choices.map((candidate) => candidate.route)).toContain(decision?.route);
    expect(chooseBotGrowthRoute({
      personality: 'raider',
      nextThreatLevel: 4,
      levels: EMPTY_LEVELS,
      mainRoute: null,
      choices: [],
    })).toBeNull();
  });

  it('activates a ready skill only when it can hit or restore something', () => {
    const base = {
      phase: MatchPhase.Assault,
      skillReady: true,
      isBusy: false,
      effectiveTargetCount: 0,
      canRestoreSelf: false,
      canRepairCore: false,
    } as const;

    expect(shouldBotActivateSkill(base)).toBe(false);
    expect(shouldBotActivateSkill({ ...base, effectiveTargetCount: 2 })).toBe(true);
    expect(shouldBotActivateSkill({ ...base, canRepairCore: true })).toBe(true);
    expect(shouldBotActivateSkill({ ...base, phase: MatchPhase.GrowthChoice })).toBe(false);
    expect(shouldBotActivateSkill({ ...base, skillReady: false, effectiveTargetCount: 2 })).toBe(false);
  });

  it('retreats from a risky expedition but never abandons an assault defense for a full bag', () => {
    const expedition = {
      phase: MatchPhase.Gather,
      healthRatio: 0.28,
      carryRatio: 0.2,
      distanceToHome: 320,
      secondsUntilAssault: 30,
      retreatReady: true,
      isBusy: false,
    } as const;

    expect(shouldBotRetreat(expedition)).toBe(true);
    expect(shouldBotRetreat({
      ...expedition,
      healthRatio: 1,
      carryRatio: 0.92,
      secondsUntilAssault: 9,
    })).toBe(true);
    expect(shouldBotRetreat({
      ...expedition,
      healthRatio: 1,
      carryRatio: 1,
      secondsUntilAssault: 30,
    })).toBe(true);
    expect(shouldBotRetreat({
      ...expedition,
      phase: MatchPhase.Assault,
      healthRatio: 1,
      carryRatio: 1,
      secondsUntilAssault: 0,
    })).toBe(false);
    expect(shouldBotRetreat({ ...expedition, distanceToHome: 80 })).toBe(false);
  });
});
