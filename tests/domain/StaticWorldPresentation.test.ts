import { describe, expect, it } from 'vitest';

import {
  basepadFrameIndex,
  buildingStaticVisual,
  coreFrameIndex,
  resourceStaticVisual,
} from '../../assets/scripts/domain/StaticWorldPresentation';

describe('static world presentation mapping', () => {
  it('maps resource depletion to ordered full medium low empty frames', () => {
    expect(resourceStaticVisual({ type: 'material', remaining: 100, maxAmount: 100 })).toEqual({
      assetId: 'RES-MATERIAL-001',
      frameIndex: 0,
    });
    expect(resourceStaticVisual({ type: 'material', remaining: 50, maxAmount: 100 }).frameIndex).toBe(1);
    expect(resourceStaticVisual({ type: 'soul', remaining: 10, maxAmount: 100 })).toEqual({
      assetId: 'RES-SOUL-001',
      frameIndex: 2,
    });
    expect(resourceStaticVisual({ type: 'soul', remaining: 0, maxAmount: 100 }).frameIndex).toBe(3);
  });

  it('uses fixed-site silhouettes before replacing them with tiered buildings', () => {
    expect(buildingStaticVisual({ buildingType: 'tower', phase: 'funding', level: 0 })).toEqual({
      assetId: 'BLD-SITE-001',
      frameIndex: 0,
    });
    expect(buildingStaticVisual({ buildingType: 'barracks', phase: 'funding', level: 0 })).toEqual({
      assetId: 'BLD-SITE-001',
      frameIndex: 1,
    });
    expect(buildingStaticVisual({ buildingType: 'territoryMarker', phase: 'funding', level: 0 })).toEqual({
      assetId: 'BLD-SITE-001',
      frameIndex: 2,
    });
    expect(buildingStaticVisual({ buildingType: 'tower', phase: 'complete', level: 2 })).toEqual({
      assetId: 'BLD-TOWER-001',
      frameIndex: 1,
    });
    expect(buildingStaticVisual({ buildingType: 'barracks', phase: 'upgrading', level: 3 })).toEqual({
      assetId: 'BLD-BARRACKS-001',
      frameIndex: 2,
    });
  });

  it('keeps faction and core growth indices deterministic and bounded', () => {
    expect((['blue', 'red', 'amber', 'violet'] as const).map((team) => basepadFrameIndex(team))).toEqual([0, 1, 2, 3]);
    expect([0, 1, 2, 3, 9].map(coreFrameIndex)).toEqual([0, 0, 1, 2, 2]);
  });
});
