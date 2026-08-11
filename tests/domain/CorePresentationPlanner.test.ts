import { describe, expect, it } from 'vitest';

import { planCorePresentation } from '../../assets/scripts/domain/CorePresentationPlanner';

describe('planCorePresentation', () => {
  it('makes the opening core visually small and undecorated', () => {
    const weak = planCorePresentation(1);
    const final = planCorePresentation(3);

    expect(weak).toMatchObject({
      coreWidth: 84,
      coreHeight: 72,
      basepadWidth: 98,
      basepadHeight: 72,
      glowRadius: 0,
      bannerCount: 0,
      territoryLineWidth: 5,
    });
    expect((weak.coreWidth * weak.coreHeight) / (final.coreWidth * final.coreHeight)).toBeLessThan(0.2);
  });

  it('adds silhouette mass, banners and light at every visible tier', () => {
    const stages = [1, 2, 3].map(planCorePresentation);

    expect(stages.map(({ coreWidth }) => coreWidth)).toEqual([84, 142, 210]);
    expect(stages.map(({ coreHeight }) => coreHeight)).toEqual([72, 118, 174]);
    expect(stages.map(({ basepadWidth }) => basepadWidth)).toEqual([98, 136, 178]);
    expect(stages.map(({ bannerCount }) => bannerCount)).toEqual([0, 1, 3]);
    expect(stages.map(({ glowRadius }) => glowRadius)).toEqual([0, 46, 72]);
    expect(stages.map(({ territoryLineWidth }) => territoryLineWidth)).toEqual([5, 9, 13]);
  });

  it('clamps out-of-range growth values to the three authored visual stages', () => {
    expect(planCorePresentation(0)).toEqual(planCorePresentation(1));
    expect(planCorePresentation(99)).toEqual(planCorePresentation(3));
  });
});
