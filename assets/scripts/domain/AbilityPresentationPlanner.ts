import type { GrowthRoute } from './GrowthRules';

export type AbilityButtonState =
  | 'locked'
  | 'ready'
  | 'cooldown'
  | 'charging'
  | 'traveling';

export interface AbilityButtonPlan {
  readonly label: string;
  readonly state: AbilityButtonState;
  readonly hint: string;
}

export interface AbilityPresentationPlayer {
  readonly mainRoute: GrowthRoute | null;
  readonly activeSkillCooldown: number;
  readonly retreatState: 'ready' | 'charging' | 'traveling' | 'cooldown';
  readonly retreatCooldown: number;
}

export interface AbilityPresentationPlan {
  readonly skill: AbilityButtonPlan;
  readonly retreat: AbilityButtonPlan;
}

const ROUTE_LABELS: Readonly<Record<GrowthRoute, string>> = {
  equipment: '神兵',
  body: '神躯',
  army: '军势',
  economy: '灵运',
  territory: '城域',
};

export function planAbilityButtons(player: AbilityPresentationPlayer): AbilityPresentationPlan {
  return {
    skill: planSkill(player.mainRoute, player.activeSkillCooldown),
    retreat: planRetreat(player.retreatState, player.retreatCooldown),
  };
}

function planSkill(route: GrowthRoute | null, cooldown: number): AbilityButtonPlan {
  if (route === null) {
    return { label: '战技\n未觉醒', state: 'locked', hint: '选择成长路线后觉醒' };
  }
  const routeLabel = ROUTE_LABELS[route];
  if (cooldown > 0) {
    return {
      label: `${routeLabel}\n${Math.ceil(cooldown)}秒`,
      state: 'cooldown',
      hint: `${routeLabel}冷却中`,
    };
  }
  return { label: `${routeLabel}\n可用`, state: 'ready', hint: `${routeLabel}已就绪` };
}

function planRetreat(
  state: AbilityPresentationPlayer['retreatState'],
  cooldown: number,
): AbilityButtonPlan {
  switch (state) {
    case 'charging':
      return { label: '归城\n蓄力', state, hint: '受击会打断归城' };
    case 'traveling':
      return { label: '归城\n疾返', state, hint: '正在返回界心' };
    case 'cooldown':
      return {
        label: `归城\n${Math.ceil(Math.max(0, cooldown))}秒`,
        state,
        hint: '归城冷却中',
      };
    case 'ready':
      return { label: '归城\n可用', state, hint: '蓄力后返回界心' };
  }
}
