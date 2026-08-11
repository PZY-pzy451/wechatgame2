import { planResultCounterfactual } from './ResultCounterfactualPlanner';
import type {
  GrowthDecisionTotals,
  PlaytestTeamId,
  PlaytestTotals,
} from './PlaytestTelemetry';

export type ResultOutcome = 'victory' | 'defeat' | 'stalemate';
export type ResultEmblem = 'radiant-core' | 'shattered-core' | 'sealed-core';
export type ResultCauseGlyph =
  | 'built-defense'
  | 'formed-build'
  | 'fed-core'
  | 'lost-cargo'
  | 'broken-line'
  | 'unfinished-defense'
  | 'thin-economy';

export interface ResultPresentationInput {
  readonly winnerId: PlaytestTeamId | null;
  readonly teamId: PlaytestTeamId;
  readonly baseTier: number;
  readonly heroScale: number;
  readonly armyVisualCount: number;
  readonly totals: PlaytestTotals;
  readonly growthDecision: GrowthDecisionTotals;
}

export interface ResultGrowthBeat {
  readonly kind: 'hero' | 'army' | 'core';
  readonly tier: 1 | 2 | 3;
}

export interface ResultPresentationPlan {
  readonly outcome: ResultOutcome;
  readonly emblem: ResultEmblem;
  readonly coreTier: 1 | 2 | 3;
  readonly bannerCount: number;
  readonly armySilhouetteCount: number;
  readonly growthBeats: readonly ResultGrowthBeat[];
  readonly causeGlyphs: readonly ResultCauseGlyph[];
  readonly nextHint: string;
}

export function planResultPresentation(input: ResultPresentationInput): ResultPresentationPlan {
  const outcome: ResultOutcome = input.winnerId === null
    ? 'stalemate'
    : input.winnerId === input.teamId
      ? 'victory'
      : 'defeat';
  const coreTier = clampTier(input.baseTier);
  const heroTier = input.heroScale >= 1.5 ? 3 : input.heroScale >= 1.15 ? 2 : 1;
  const armyTier = input.armyVisualCount >= 20 ? 3 : input.armyVisualCount >= 6 ? 2 : 1;
  const armySilhouetteCount = input.armyVisualCount >= 20
    ? 8
    : input.armyVisualCount >= 12
      ? 6
      : input.armyVisualCount >= 6
        ? 4
        : 2;
  const bannerCount = outcome === 'defeat' ? 0 : coreTier >= 3 ? 3 : coreTier >= 2 ? 1 : 0;

  return {
    outcome,
    emblem: outcome === 'victory'
      ? 'radiant-core'
      : outcome === 'defeat'
        ? 'shattered-core'
        : 'sealed-core',
    coreTier,
    bannerCount,
    armySilhouetteCount,
    growthBeats: [
      { kind: 'hero', tier: heroTier },
      { kind: 'army', tier: armyTier },
      { kind: 'core', tier: coreTier },
    ],
    causeGlyphs: resultCauseGlyphs(outcome, input.totals),
    nextHint: planResultCounterfactual({
      outcome,
      totals: input.totals,
      growthDecision: input.growthDecision,
    }).text,
  };
}

function clampTier(value: number): 1 | 2 | 3 {
  const tier = Number.isFinite(value) ? Math.max(1, Math.min(3, Math.floor(value))) : 1;
  return tier as 1 | 2 | 3;
}

function resultCauseGlyphs(
  outcome: ResultOutcome,
  totals: PlaytestTotals,
): readonly ResultCauseGlyph[] {
  const candidates: ResultCauseGlyph[] = [];
  if (outcome === 'victory') {
    if (totals.buildsCompleted > 0) candidates.push('built-defense');
    if (totals.growthChoices > 0) candidates.push('formed-build');
    if (totals.deposited >= 20) candidates.push('fed-core');
  } else {
    if (totals.dropped > 0) candidates.push('lost-cargo');
    if (totals.defeats >= 2) candidates.push('broken-line');
    if (totals.buildsCompleted === 0) candidates.push('unfinished-defense');
    if (totals.deposited < 20) candidates.push('thin-economy');
  }
  return candidates.slice(0, 2);
}
