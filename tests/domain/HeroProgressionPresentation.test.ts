import { describe, expect, it } from 'vitest';

import { planHeroProgressionAppearance } from '../../assets/scripts/domain/HeroProgressionPresentation';

describe('planHeroProgressionAppearance', () => {
  it('makes the opening form small, cold, and visibly damaged', () => {
    expect(planHeroProgressionAppearance(0)).toEqual({
      scale: 0.9,
      tint: { r: 158, g: 168, b: 176 },
      armorTier: 0,
      auraRings: 0,
      damaged: true,
      clothTearCount: 2,
    });
  });

  it('restores color before adding armor and a large awakened aura', () => {
    expect(planHeroProgressionAppearance(1)).toMatchObject({
      scale: 0.97,
      damaged: false,
      armorTier: 0,
      auraRings: 0,
    });
    expect(planHeroProgressionAppearance(2)).toMatchObject({
      scale: 1.04,
      armorTier: 1,
      auraRings: 0,
    });
    expect(planHeroProgressionAppearance(3)).toMatchObject({
      scale: 1.18,
      tint: { r: 255, g: 255, b: 255 },
      armorTier: 2,
      auraRings: 2,
      damaged: false,
    });
  });
});
