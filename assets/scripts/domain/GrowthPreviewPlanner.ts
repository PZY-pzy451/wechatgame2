import type { GrowthChoice, GrowthRoute, GrowthState } from './GrowthRules';
import { divineWeaponProfile, type DivineWeaponSilhouette } from './DivineWeaponRules';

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

export type GrowthPreviewSceneKind = 'duel' | 'giant' | 'formation' | 'caravan' | 'stronghold';

export type GrowthDecisionGlyph =
  | { readonly role: 'effective'; readonly value: GrowthEffectiveTarget; readonly shape: 'solid' }
  | { readonly role: 'sacrifice'; readonly value: GrowthOpportunityCost; readonly shape: 'notched' };

export interface GrowthPreviewScene {
  readonly heroScalePercent: number;
  readonly weaponTier: number;
  readonly weaponLength: number;
  readonly weaponSilhouette: DivineWeaponSilhouette;
  readonly unitCount: number;
  readonly cartTier: number;
  readonly cargoCount: number;
  readonly coreTier: number;
  readonly boundaryRadius: number;
  readonly bannerCount: number;
}

export interface GrowthPreviewPlan {
  readonly route: GrowthRoute;
  readonly metric: GrowthPreviewMetric;
  readonly beforeValue: number;
  readonly afterValue: number;
  readonly effectiveAgainst: GrowthEffectiveTarget;
  readonly opportunityCost: GrowthOpportunityCost;
  readonly sacrifice: GrowthOpportunityCost;
  readonly decisionGlyphs: readonly [GrowthDecisionGlyph, GrowthDecisionGlyph];
  readonly sceneKind: GrowthPreviewSceneKind;
  readonly beforeScene: GrowthPreviewScene;
  readonly afterScene: GrowthPreviewScene;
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
  const beforeScene = growthPreviewScene(state, {});
  const afterScene = growthPreviewScene(state, choice.visualDelta);
  const scene = {
    sceneKind: sceneKindFor(choice.route),
    beforeScene,
    afterScene,
  } as const;
  switch (choice.route) {
    case 'equipment':
      return {
        route: choice.route,
        metric: 'weapon-tier',
        beforeValue: state.weaponTier,
        afterValue: choice.visualDelta.weaponTier ?? state.weaponTier,
        ...decisionFields(threatLevel >= 7 ? 'boss' : 'elite', 'defense'),
        ...scene,
      };
    case 'body':
      return {
        route: choice.route,
        metric: 'hero-scale-percent',
        beforeValue: Math.round(state.heroScale * 100),
        afterValue: Math.round((choice.visualDelta.heroScale ?? state.heroScale) * 100),
        ...decisionFields('boss', 'range'),
        ...scene,
      };
    case 'army':
      return {
        route: choice.route,
        metric: 'squad-count',
        beforeValue: state.armyCap,
        afterValue: choice.visualDelta.squadVisualCount ?? state.armyCap,
        ...decisionFields('swarm', 'hero'),
        ...scene,
      };
    case 'economy':
      return {
        route: choice.route,
        metric: 'cart-tier',
        beforeValue: state.resourceCartTier,
        afterValue: choice.visualDelta.resourceCartTier ?? state.resourceCartTier,
        ...decisionFields('resource', 'immediate-combat'),
        ...scene,
      };
    case 'territory':
      return {
        route: choice.route,
        metric: 'territory-radius',
        beforeValue: Math.round(state.territoryRadius),
        afterValue: Math.round(choice.visualDelta.territoryRadius ?? state.territoryRadius),
        ...decisionFields('siege', 'mobility'),
        ...scene,
      };
  }
}

function decisionFields(
  effectiveAgainst: GrowthEffectiveTarget,
  sacrifice: GrowthOpportunityCost,
): Pick<
  GrowthPreviewPlan,
  'effectiveAgainst' | 'opportunityCost' | 'sacrifice' | 'decisionGlyphs'
> {
  return {
    effectiveAgainst,
    opportunityCost: sacrifice,
    sacrifice,
    decisionGlyphs: [
      { role: 'effective', value: effectiveAgainst, shape: 'solid' },
      { role: 'sacrifice', value: sacrifice, shape: 'notched' },
    ],
  };
}

function growthPreviewScene(
  state: GrowthState,
  visualDelta: GrowthChoice['visualDelta'] | Record<string, never>,
): GrowthPreviewScene {
  const cartTier = visualDelta.resourceCartTier ?? state.resourceCartTier;
  const coreTier = visualDelta.baseTier ?? state.baseTier;
  const weapon = divineWeaponProfile(visualDelta.weaponTier ?? state.weaponTier);
  return {
    heroScalePercent: Math.round((visualDelta.heroScale ?? state.heroScale) * 100),
    weaponTier: weapon.tier,
    weaponLength: weapon.length,
    weaponSilhouette: weapon.silhouette,
    unitCount: visualDelta.squadVisualCount ?? state.armyCap,
    cartTier,
    cargoCount: cartTier <= 0 ? 0 : cartTier * 2,
    coreTier,
    boundaryRadius: Math.round(visualDelta.territoryRadius ?? state.territoryRadius),
    bannerCount: coreTier >= 3 ? 3 : coreTier >= 2 ? 1 : 0,
  };
}

function sceneKindFor(route: GrowthRoute): GrowthPreviewSceneKind {
  switch (route) {
    case 'equipment': return 'duel';
    case 'body': return 'giant';
    case 'army': return 'formation';
    case 'economy': return 'caravan';
    case 'territory': return 'stronghold';
  }
}
