import type { ResourceType } from './ResourceRules';

export type HeroFormStage = 0 | 1 | 2 | 3;

export interface ResourceContributionState {
  readonly depositedMaterial: number;
  readonly depositedSoul: number;
  readonly contribution: number;
  readonly formStage: HeroFormStage;
}

export interface HeroFormStats {
  readonly damageMultiplier: number;
  readonly maxHpMultiplier: number;
  readonly visualScale: number;
}

export interface ContributionProgress {
  readonly currentThreshold: number;
  readonly nextThreshold: number | null;
  readonly ratio: number;
  readonly remaining: number;
}

export const HERO_FORM_THRESHOLDS = [0, 120, 360, 720] as const;

const RESOURCE_CONTRIBUTION_WEIGHT: Readonly<Record<ResourceType, number>> = {
  material: 1,
  soul: 2,
};

const HERO_FORM_STATS: Readonly<Record<HeroFormStage, HeroFormStats>> = {
  0: { damageMultiplier: 0.9, maxHpMultiplier: 0.9, visualScale: 0.9 },
  1: { damageMultiplier: 1.05, maxHpMultiplier: 0.97, visualScale: 0.97 },
  2: { damageMultiplier: 1.1, maxHpMultiplier: 1.04, visualScale: 1.04 },
  3: { damageMultiplier: 1.18, maxHpMultiplier: 1.12, visualScale: 1.18 },
};

function assertDepositAmount(amount: number): void {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError(`deposit amount must be a finite non-negative number; received ${amount}`);
  }
}

export function heroFormStageForContribution(contribution: number): HeroFormStage {
  if (!Number.isFinite(contribution) || contribution < 0) {
    throw new RangeError(`contribution must be a finite non-negative number; received ${contribution}`);
  }
  if (contribution >= HERO_FORM_THRESHOLDS[3]) return 3;
  if (contribution >= HERO_FORM_THRESHOLDS[2]) return 2;
  if (contribution >= HERO_FORM_THRESHOLDS[1]) return 1;
  return 0;
}

export function createResourceContributionState(): ResourceContributionState {
  return {
    depositedMaterial: 0,
    depositedSoul: 0,
    contribution: 0,
    formStage: 0,
  };
}

export function recordResourceDeposit(
  state: ResourceContributionState,
  resource: ResourceType,
  amount: number,
): ResourceContributionState {
  assertDepositAmount(amount);
  const contribution = state.contribution + amount * RESOURCE_CONTRIBUTION_WEIGHT[resource];

  return {
    depositedMaterial: state.depositedMaterial + (resource === 'material' ? amount : 0),
    depositedSoul: state.depositedSoul + (resource === 'soul' ? amount : 0),
    contribution,
    formStage: heroFormStageForContribution(contribution),
  };
}

export function heroFormStats(stage: HeroFormStage): HeroFormStats {
  return HERO_FORM_STATS[stage];
}

export function contributionProgress(state: ResourceContributionState): ContributionProgress {
  const currentThreshold = HERO_FORM_THRESHOLDS[state.formStage];
  if (state.formStage === 3) {
    return { currentThreshold, nextThreshold: null, ratio: 1, remaining: 0 };
  }

  const nextThreshold = HERO_FORM_THRESHOLDS[state.formStage + 1];
  return {
    currentThreshold,
    nextThreshold,
    ratio: (state.contribution - currentThreshold) / (nextThreshold - currentThreshold),
    remaining: Math.max(0, nextThreshold - state.contribution),
  };
}
