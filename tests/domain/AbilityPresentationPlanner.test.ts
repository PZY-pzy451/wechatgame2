import { describe, expect, it } from 'vitest';

import { planAbilityButtons } from '../../assets/scripts/domain/AbilityPresentationPlanner';
import type { GrowthRoute } from '../../assets/scripts/domain/GrowthRules';

const routeLabels: Readonly<Record<GrowthRoute, string>> = {
  equipment: '神兵',
  body: '神躯',
  army: '军势',
  economy: '灵运',
  territory: '城域',
};

describe('AbilityPresentationPlanner', () => {
  it('names every growth-route skill and exposes ready/cooldown meaning', () => {
    for (const [route, label] of Object.entries(routeLabels) as [GrowthRoute, string][]) {
      const ready = planAbilityButtons(player({ mainRoute: route }));
      const cooling = planAbilityButtons(player({ mainRoute: route, activeSkillCooldown: 2.2 }));

      expect(ready.skill).toEqual({ label: `${label}\n可用`, state: 'ready', hint: `${label}已就绪` });
      expect(cooling.skill).toEqual({ label: `${label}\n3秒`, state: 'cooldown', hint: `${label}冷却中` });
    }
  });

  it('makes the locked skill state explicit before a route is selected', () => {
    expect(planAbilityButtons(player()).skill).toEqual({
      label: '战技\n未觉醒',
      state: 'locked',
      hint: '选择成长路线后觉醒',
    });
  });

  it('names every retreat state without icon-only shorthand', () => {
    expect(planAbilityButtons(player()).retreat).toMatchObject({ label: '归城\n可用', state: 'ready' });
    expect(planAbilityButtons(player({ retreatState: 'charging' })).retreat)
      .toMatchObject({ label: '归城\n蓄力', state: 'charging' });
    expect(planAbilityButtons(player({ retreatState: 'traveling' })).retreat)
      .toMatchObject({ label: '归城\n疾返', state: 'traveling' });
    expect(planAbilityButtons(player({ retreatState: 'cooldown', retreatCooldown: 4.01 })).retreat)
      .toMatchObject({ label: '归城\n5秒', state: 'cooldown' });
  });
});

function player(overrides: Partial<{
  mainRoute: GrowthRoute | null;
  activeSkillCooldown: number;
  retreatState: 'ready' | 'charging' | 'traveling' | 'cooldown';
  retreatCooldown: number;
}> = {}) {
  return {
    mainRoute: null,
    activeSkillCooldown: 0,
    retreatState: 'ready' as const,
    retreatCooldown: 0,
    ...overrides,
  };
}
