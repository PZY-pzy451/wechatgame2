import { heroFormStats, type HeroFormStage } from './ResourceGrowthRules';

export interface HeroProgressionTint {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface HeroProgressionAppearance {
  readonly scale: number;
  readonly tint: HeroProgressionTint;
  readonly armorTier: 0 | 1 | 2;
  readonly auraRings: 0 | 1 | 2;
  readonly damaged: boolean;
  readonly clothTearCount: 0 | 2;
}

const APPEARANCE_BY_STAGE: Readonly<Record<HeroFormStage, Omit<HeroProgressionAppearance, 'scale'>>> = {
  0: {
    tint: { r: 158, g: 168, b: 176 },
    armorTier: 0,
    auraRings: 0,
    damaged: true,
    clothTearCount: 2,
  },
  1: {
    tint: { r: 222, g: 230, b: 234 },
    armorTier: 0,
    auraRings: 0,
    damaged: false,
    clothTearCount: 0,
  },
  2: {
    tint: { r: 246, g: 249, b: 250 },
    armorTier: 1,
    auraRings: 0,
    damaged: false,
    clothTearCount: 0,
  },
  3: {
    tint: { r: 255, g: 255, b: 255 },
    armorTier: 2,
    auraRings: 2,
    damaged: false,
    clothTearCount: 0,
  },
};

export function planHeroProgressionAppearance(
  stage: HeroFormStage,
): HeroProgressionAppearance {
  return {
    scale: heroFormStats(stage).visualScale,
    ...APPEARANCE_BY_STAGE[stage],
  };
}
