import { describe, expect, it } from 'vitest';
import {
  chooseAssaultBotIntent,
  type BotAssaultStrategyInput,
} from '../../assets/scripts/domain/BotAssaultStrategy';

function input(overrides: Partial<BotAssaultStrategyInput> = {}): BotAssaultStrategyInput {
  return {
    personality: 'raider',
    ownCoreHp: 500,
    ownMaxCoreHp: 600,
    carriedAmount: 20,
    carryCapacity: 100,
    enemies: [
      { id: 'red', coreHp: 420, maxCoreHp: 600, eliminated: false },
      { id: 'amber', coreHp: 300, maxCoreHp: 600, eliminated: false },
    ],
    ...overrides,
  };
}

describe('chooseAssaultBotIntent', () => {
  it('always keeps economy personalities on defense', () => {
    expect(chooseAssaultBotIntent(input({ personality: 'economy' }))).toEqual({ action: 'defend' });
  });

  it('defends when own core is below 65% or carry is above 35%', () => {
    expect(chooseAssaultBotIntent(input({ ownCoreHp: 389 })).action).toBe('defend');
    expect(chooseAssaultBotIntent(input({ carriedAmount: 36 })).action).toBe('defend');
  });

  it('raids the lowest-core qualifying enemy with a stable id tie-break', () => {
    expect(chooseAssaultBotIntent(input())).toEqual({ action: 'raid', targetId: 'amber' });
    expect(chooseAssaultBotIntent(input({
      enemies: [
        { id: 'violet', coreHp: 300, maxCoreHp: 600, eliminated: false },
        { id: 'amber', coreHp: 300, maxCoreHp: 600, eliminated: false },
      ],
    }))).toEqual({ action: 'raid', targetId: 'amber' });
  });

  it('defends when every surviving enemy core is above 75%', () => {
    expect(chooseAssaultBotIntent(input({
      enemies: [
        { id: 'red', coreHp: 451, maxCoreHp: 600, eliminated: false },
        { id: 'amber', coreHp: 590, maxCoreHp: 600, eliminated: false },
      ],
    }))).toEqual({ action: 'defend' });
  });
});
