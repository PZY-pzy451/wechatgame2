import { describe, expect, it } from 'vitest';

import { planCombatCausality } from '../../assets/scripts/domain/CombatCausalityPlanner';
import type { LocalMatchEvent } from '../../assets/scripts/simulation/LocalMatchSimulation';

const players = {
  blue: { displayName: '青霄' },
  red: { displayName: '赤魇' },
};

describe('CombatCausalityPlanner', () => {
  it('explains whether local core damage came from the tide or an enemy player', () => {
    expect(planCombatCausality([
      event({ code: 'CORE_DAMAGED', teamId: 'blue', value: 75, sourceId: 'monster-9', message: '攻城妖轰击' }),
    ], 'blue', 10.5, players)?.text).toBe('界心受击 · 攻城妖轰击 · 剩余 75%');

    expect(planCombatCausality([
      event({ code: 'CORE_DAMAGED', teamId: 'blue', value: 50, sourceId: 'red', message: '赤魇突袭' }),
    ], 'blue', 10.5, players)?.text).toBe('界心受击 · 赤魇突袭 · 剩余 50%');
  });

  it('turns skill and retreat events into explicit action-result feedback', () => {
    expect(planCombatCausality([
      event({ code: 'ACTIVE_SKILL', teamId: 'blue', value: 3 }),
    ], 'blue', 10.5, players)?.text).toBe('战技命中 3 个目标');

    expect(planCombatCausality([
      event({ code: 'RETREAT_INTERRUPTED', teamId: 'blue' }),
    ], 'blue', 10.5, players)?.text).toBe('归城被打断 · 遭受攻击');
  });

  it('ignores remote personal events and expires causality after 2.4 seconds', () => {
    expect(planCombatCausality([
      event({ code: 'ACTIVE_SKILL', teamId: 'red', value: 2 }),
    ], 'blue', 10.5, players)).toBeNull();
    expect(planCombatCausality([
      event({ code: 'RETREAT_INTERRUPTED', teamId: 'blue' }),
    ], 'blue', 12.41, players)).toBeNull();
  });
});

function event(overrides: Partial<LocalMatchEvent>): LocalMatchEvent {
  return {
    serial: 1,
    atSeconds: 10,
    code: 'ACTIVE_SKILL',
    message: 'event',
    ...overrides,
  };
}
