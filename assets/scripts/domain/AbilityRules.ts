import type { GrowthRoute, GrowthState } from './GrowthRules';

export type ActiveSkillKind = 'cleave' | 'shockwave' | 'volley' | 'quickStrike' | 'ward';

export interface ActiveSkillProfile {
  readonly route: GrowthRoute;
  readonly kind: ActiveSkillKind;
  readonly cooldownSeconds: number;
  readonly range: number;
  readonly damage: number;
  readonly targetCount: number;
  readonly selfHeal: number;
  readonly coreRepair: number;
}

export function deriveActiveSkillProfile(growth: GrowthState): ActiveSkillProfile | null {
  const route = growth.mainRoute;
  if (route === null) return null;
  const level = growth.levels[route];
  switch (route) {
    case 'equipment':
      return {
        route,
        kind: 'cleave',
        cooldownSeconds: 8,
        range: 180 + level * 15,
        damage: 34 + level * 8,
        targetCount: level >= 2 ? 2 : 1,
        selfHeal: 0,
        coreRepair: 0,
      };
    case 'body':
      return {
        route,
        kind: 'shockwave',
        cooldownSeconds: 9,
        range: 100 + level * 20,
        damage: 22 + level * 7,
        targetCount: 99,
        selfHeal: 10 + level * 6,
        coreRepair: 0,
      };
    case 'army':
      return {
        route,
        kind: 'volley',
        cooldownSeconds: 10,
        range: 210,
        damage: 18 + level * 5,
        targetCount: 2 + level,
        selfHeal: 0,
        coreRepair: 0,
      };
    case 'economy':
      return {
        route,
        kind: 'quickStrike',
        cooldownSeconds: 7 - level,
        range: 175,
        damage: 24 + level * 4,
        targetCount: 1,
        selfHeal: 0,
        coreRepair: 0,
      };
    case 'territory':
      return {
        route,
        kind: 'ward',
        cooldownSeconds: 9,
        range: growth.territoryRadius,
        damage: 20 + level * 5,
        targetCount: 3,
        selfHeal: 0,
        coreRepair: 20 + level * 10,
      };
  }
}
