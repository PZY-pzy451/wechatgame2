import { describe, expect, it } from 'vitest';

import {
  GROWTH_SELECTION_ACCEPTANCE_SECONDS,
  growthSelectionAcceptanceProgress,
  planGrowthPreview,
} from '../../assets/scripts/domain/GrowthPreviewPlanner';
import {
  createGrowthState,
  type GrowthChoice,
  type GrowthRoute,
} from '../../assets/scripts/domain/GrowthRules';

const CHOICES: Readonly<Record<GrowthRoute, GrowthChoice>> = {
  equipment: {
    route: 'equipment',
    nextLevel: 1,
    visualDelta: { route: 'equipment', level: 1, weaponTier: 2 },
  },
  body: {
    route: 'body',
    nextLevel: 1,
    visualDelta: { route: 'body', level: 1, heroScale: 1.15 },
  },
  army: {
    route: 'army',
    nextLevel: 1,
    visualDelta: { route: 'army', level: 1, squadVisualCount: 6 },
  },
  economy: {
    route: 'economy',
    nextLevel: 1,
    visualDelta: { route: 'economy', level: 1, resourceCartTier: 1 },
  },
  territory: {
    route: 'territory',
    nextLevel: 1,
    visualDelta: {
      route: 'territory',
      level: 1,
      territoryRadius: 210,
      buildSlots: 2,
      baseTier: 1,
    },
  },
};

describe('planGrowthPreview', () => {
  it.each([
    ['equipment', 'weapon-tier', 1, 2, 'elite', 'defense'],
    ['body', 'hero-scale-percent', 100, 115, 'boss', 'range'],
    ['army', 'squad-count', 2, 6, 'swarm', 'hero'],
    ['economy', 'cart-tier', 0, 1, 'resource', 'immediate-combat'],
    ['territory', 'territory-radius', 180, 210, 'siege', 'mobility'],
  ] as const)(
    'describes the visible consequence and tradeoff for %s',
    (route, metric, beforeValue, afterValue, effectiveAgainst, opportunityCost) => {
      expect(planGrowthPreview(CHOICES[route], createGrowthState(), 2)).toMatchObject({
        route,
        metric,
        beforeValue,
        afterValue,
        effectiveAgainst,
        opportunityCost,
        sacrifice: opportunityCost,
        decisionGlyphs: [
          { role: 'effective', value: effectiveAgainst, shape: 'solid' },
          { role: 'sacrifice', value: opportunityCost, shape: 'notched' },
        ],
      });
    },
  );

  it.each([
    ['equipment', 'duel', { weaponTier: 1, weaponLength: 28, weaponSilhouette: 'broken' }, { weaponTier: 2, weaponLength: 40, weaponSilhouette: 'restored' }],
    ['body', 'giant', { heroScalePercent: 100 }, { heroScalePercent: 115 }],
    ['army', 'formation', { unitCount: 2 }, { unitCount: 6 }],
    ['economy', 'caravan', { cartTier: 0, cargoCount: 0 }, { cartTier: 1, cargoCount: 2 }],
    ['territory', 'stronghold', { boundaryRadius: 180 }, { boundaryRadius: 210 }],
  ] as const)(
    'provides a concrete before/after battlefield scene for %s',
    (route, sceneKind, before, after) => {
      const preview = planGrowthPreview(CHOICES[route], createGrowthState(), 2);

      expect(preview.sceneKind).toBe(sceneKind);
      expect(preview.beforeScene).toMatchObject(before);
      expect(preview.afterScene).toMatchObject(after);
    },
  );

  it('switches equipment threat-fit to boss at threat seven', () => {
    expect(planGrowthPreview(CHOICES.equipment, createGrowthState(), 7)).toMatchObject({
      metric: 'weapon-tier',
      beforeValue: 1,
      afterValue: 2,
      effectiveAgainst: 'boss',
      opportunityCost: 'defense',
    });
  });

  it('keeps body focused on bosses at every threat level', () => {
    expect(planGrowthPreview(CHOICES.body, createGrowthState(), 1).effectiveAgainst).toBe('boss');
    expect(planGrowthPreview(CHOICES.body, createGrowthState(), 7).effectiveAgainst).toBe('boss');
  });

  it('holds a growth selection acceptance lock for 220 milliseconds', () => {
    const selectedAtSeconds = 10;

    expect(GROWTH_SELECTION_ACCEPTANCE_SECONDS).toBe(0.22);
    expect(growthSelectionAcceptanceProgress(selectedAtSeconds, 10)).toBe(1);
    expect(growthSelectionAcceptanceProgress(selectedAtSeconds, 10.11)).toBeCloseTo(0.5, 6);
    expect(growthSelectionAcceptanceProgress(selectedAtSeconds, 10.219)).toBeGreaterThan(0);
    expect(growthSelectionAcceptanceProgress(selectedAtSeconds, 10.22)).toBe(0);
    expect(growthSelectionAcceptanceProgress(selectedAtSeconds, 11)).toBe(0);
  });
});
