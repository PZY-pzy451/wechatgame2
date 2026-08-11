export interface CorePresentationPlan {
  readonly tier: 1 | 2 | 3;
  readonly coreWidth: number;
  readonly coreHeight: number;
  readonly basepadWidth: number;
  readonly basepadHeight: number;
  readonly glowRadius: number;
  readonly glowAlpha: number;
  readonly bannerCount: number;
  readonly territoryLineWidth: number;
}

const CORE_PRESENTATION_STAGES: readonly CorePresentationPlan[] = [
  {
    tier: 1,
    coreWidth: 84,
    coreHeight: 72,
    basepadWidth: 98,
    basepadHeight: 72,
    glowRadius: 0,
    glowAlpha: 0,
    bannerCount: 0,
    territoryLineWidth: 5,
  },
  {
    tier: 2,
    coreWidth: 142,
    coreHeight: 118,
    basepadWidth: 136,
    basepadHeight: 100,
    glowRadius: 46,
    glowAlpha: 36,
    bannerCount: 1,
    territoryLineWidth: 9,
  },
  {
    tier: 3,
    coreWidth: 210,
    coreHeight: 174,
    basepadWidth: 178,
    basepadHeight: 132,
    glowRadius: 72,
    glowAlpha: 68,
    bannerCount: 3,
    territoryLineWidth: 13,
  },
];

export function planCorePresentation(baseTier: number): CorePresentationPlan {
  const normalized = Number.isFinite(baseTier) ? Math.floor(baseTier) : 1;
  const tier = Math.max(1, Math.min(3, normalized));
  return CORE_PRESENTATION_STAGES[tier - 1];
}
