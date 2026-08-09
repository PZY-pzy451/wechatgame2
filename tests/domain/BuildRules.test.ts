import { describe, expect, it } from 'vitest';

import {
  advanceBuild,
  applyDeposit,
  beginUpgrade,
  createBuildSite,
  getBuildFundingState,
} from '../../assets/scripts/domain/BuildRules';
import type { CarriedInventory } from '../../assets/scripts/domain/ResourceRules';

const inventory = (material: number, soul = 0): CarriedInventory => ({
  material,
  soul,
  capacity: 100,
});

describe('automatic construction funding', () => {
  it('exposes exact shape-coded funding ratios without duplicating costs in presentation', () => {
    const site = createBuildSite({
      id: 'funding-readout',
      buildingType: 'tower',
      cost: { material: 10, soul: 4 },
      buildSeconds: 4,
    });
    expect(getBuildFundingState(site)).toEqual({
      materialFundedRatio: 0,
      soulFundedRatio: 0,
      nextRequiredResource: 'material',
    });

    const material = applyDeposit(site, inventory(5, 4), 'material', 5);
    expect(getBuildFundingState(material.site)).toEqual({
      materialFundedRatio: 0.5,
      soulFundedRatio: 0,
      nextRequiredResource: 'material',
    });

    const materialComplete = applyDeposit(material.site, inventory(5, 4), 'material', 5);
    const fullyFunded = applyDeposit(materialComplete.site, materialComplete.carried, 'soul', 4);
    expect(getBuildFundingState(fullyFunded.site)).toEqual({
      materialFundedRatio: 1,
      soulFundedRatio: 1,
      nextRequiredResource: null,
    });
  });

  it('switches from funding to building at the exact cost without confirmation input', () => {
    const site = createBuildSite({
      id: 'tower-a',
      buildingType: 'tower',
      cost: { material: 10, soul: 2 },
      buildSeconds: 4,
    });
    const materialResult = applyDeposit(site, inventory(10, 2), 'material', 10);
    expect(materialResult.site.phase).toBe('funding');

    const soulResult = applyDeposit(materialResult.site, materialResult.carried, 'soul', 9);
    expect(soulResult).toEqual({
      site: {
        ...site,
        phase: 'building',
        funded: { material: 10, soul: 2 },
      },
      carried: inventory(0, 0),
      transferred: 2,
    });
  });

  it('never transfers more than the remaining cost', () => {
    const site = createBuildSite({
      id: 'barracks-a',
      buildingType: 'barracks',
      cost: { material: 8, soul: 0 },
      buildSeconds: 5,
    });
    const result = applyDeposit(site, inventory(20), 'material', 20);
    expect(result.transferred).toBe(8);
    expect(result.carried.material).toBe(12);
  });
});

describe('automatic construction timer', () => {
  it('keeps construction progressing after the actor leaves the deposit zone', () => {
    const funded = applyDeposit(
      createBuildSite({
        id: 'marker-a',
        buildingType: 'territoryMarker',
        cost: { material: 5, soul: 0 },
        buildSeconds: 4,
      }),
      inventory(5),
      'material',
      5,
    ).site;

    expect(advanceBuild(funded, 1.5)).toMatchObject({
      phase: 'building',
      progressSeconds: 1.5,
    });
  });

  it('unlocks the building effect exactly once on completion', () => {
    const funded = applyDeposit(
      createBuildSite({
        id: 'tower-b',
        buildingType: 'tower',
        cost: { material: 5, soul: 0 },
        buildSeconds: 2,
      }),
      inventory(5),
      'material',
      5,
    ).site;

    const completed = advanceBuild(funded, 2);
    expect(completed).toMatchObject({ phase: 'complete', level: 1, effectUnlockCount: 1 });
    expect(advanceBuild(completed, 20)).toEqual(completed);
  });

  it('uses the upgrading phase and unlocks the next effect once', () => {
    const levelOne = advanceBuild(
      applyDeposit(
        createBuildSite({
          id: 'tower-c',
          buildingType: 'tower',
          cost: { material: 2, soul: 0 },
          buildSeconds: 1,
        }),
        inventory(2),
        'material',
        2,
      ).site,
      1,
    );
    const upgrade = beginUpgrade(levelOne, { material: 3, soul: 1 }, 2);
    const fundedUpgrade = applyDeposit(
      applyDeposit(upgrade, inventory(3, 1), 'material', 3).site,
      inventory(0, 1),
      'soul',
      1,
    ).site;

    expect(fundedUpgrade.phase).toBe('upgrading');
    expect(advanceBuild(fundedUpgrade, 2)).toMatchObject({
      phase: 'complete',
      level: 2,
      effectUnlockCount: 2,
    });
  });
});
