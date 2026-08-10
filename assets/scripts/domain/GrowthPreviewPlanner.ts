import type { GrowthChoice, GrowthRoute, GrowthState } from './GrowthRules';

export type GrowthPreviewMetric =
  | 'weapon-tier'
  | 'hero-scale-percent'
  | 'squad-count'
  | 'cart-tier'
  | 'territory-radius';

export type GrowthEffectiveTarget = 'elite' | 'boss' | 'swarm' | 'resource' | 'siege';
export type GrowthOpportunityCost =
  | 'defense'
  | 'range'
  | 'hero'
  | 'immediate-combat'
  | 'mobility';

export interface GrowthPreviewPlan {
  readonly route: GrowthRoute;
  readonly metric: GrowthPreviewMetric;
  readonly beforeValue: number;
  readonly afterValue: number;
  readonly effectiveAgainst: GrowthEffectiveTarget;
  readonly opportunityCost: GrowthOpportunityCost;
}

export const GROWTH_SELECTION_ACCEPTANCE_SECONDS = 0.22;

export function growthSelectionAcceptanceProgress(
  selectedAtSeconds: number,
  elapsedSeconds: number,
): number {
  if (!Number.isFinite(selectedAtSeconds) || !Number.isFinite(elapsedSeconds)) return 0;
  const age = Math.max(0, elapsedSeconds - selectedAtSeconds);
  if (age >= GROWTH_SELECTION_ACCEPTANCE_SECONDS) return 0;
  return Math.max(0, Math.min(1, 1 - age / GROWTH_SELECTION_ACCEPTANCE_SECONDS));
}

export function planGrowthPreview(
  choice: GrowthChoice,
  state: GrowthState,
  threatLevel: number,
): GrowthPreviewPlan {
  switch (choice.route) {
    case 'equipment':
      return {
        route: choice.route,
        metric: 'weapon-tier',
        beforeValue: state.weaponTier,
        afterValue: choice.visualDelta.weaponTier ?? state.weaponTier,
        effectiveAgainst: threatLevel >= 7 ? 'boss' : 'elite',
        opportunityCost: 'defense',
      };
    case 'body':
      return {
        route: choice.route,
        metric: 'hero-scale-percent',
        beforeValue: Math.round(state.heroScale * 100),
        afterValue: Math.round((choice.visualDelta.heroScale ?? state.heroScale) * 100),
        effectiveAgainst: 'boss',
        opportunityCost: 'range',
      };
    case 'army':
      return {
        route: choice.route,
        metric: 'squad-count',
        beforeValue: state.armyCap,
        afterValue: choice.visualDelta.squadVisualCount ?? state.armyCap,
        effectiveAgainst: 'swarm',
        opportunityCost: 'hero',
      };
    case 'economy':
      return {
        route: choice.route,
        metric: 'cart-tier',
        beforeValue: state.resourceCartTier,
        afterValue: choice.visualDelta.resourceCartTier ?? state.resourceCartTier,
        effectiveAgainst: 'resource',
        opportunityCost: 'immediate-combat',
      };
    case 'territory':
      return {
        route: choice.route,
        metric: 'territory-radius',
        beforeValue: Math.round(state.territoryRadius),
        afterValue: Math.round(choice.visualDelta.territoryRadius ?? state.territoryRadius),
        effectiveAgainst: 'siege',
        opportunityCost: 'mobility',
      };
  }
}
