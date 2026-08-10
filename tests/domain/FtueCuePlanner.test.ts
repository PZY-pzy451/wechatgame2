import { describe, expect, it } from 'vitest';
import { planFtueCue, type FtueCueInput } from '../../assets/scripts/domain/FtueCuePlanner';

function input(overrides: Partial<FtueCueInput> = {}): FtueCueInput {
  return {
    elapsedSeconds: 5,
    player: {
      position: { x: 0, y: 0 },
      homePosition: { x: -400, y: -100 },
      carriedMaterial: 0,
      carriedSoul: 0,
      preferredBuildingType: 'tower',
    },
    milestones: {
      firstCollectSeconds: null,
      firstDepositSeconds: null,
      firstBuildCompleteSeconds: null,
    },
    resources: [
      { id: 'far', type: 'material', sourceKind: 'world', remaining: 20, position: { x: 200, y: 0 } },
      { id: 'near', type: 'material', sourceKind: 'world', remaining: 20, position: { x: 80, y: 0 } },
      { id: 'soul', type: 'soul', sourceKind: 'world', remaining: 20, position: { x: 20, y: 0 } },
    ],
    buildings: [
      { id: 'blue-tower', buildingType: 'tower', teamId: 'blue', level: 0, position: { x: -350, y: -70 } },
      { id: 'red-tower', buildingType: 'tower', teamId: 'red', level: 0, position: { x: 350, y: 70 } },
    ],
    ...overrides,
  };
}

describe('planFtueCue', () => {
  it('points to the nearest available ordinary material before first collection', () => {
    expect(planFtueCue(input())).toEqual({
      stage: 'resource',
      targetId: 'near',
      target: { x: 80, y: 0 },
    });
  });

  it('points home while carrying before the first deposit', () => {
    const state = input();
    expect(planFtueCue({
      ...state,
      player: { ...state.player, carriedMaterial: 18 },
      milestones: { ...state.milestones, firstCollectSeconds: 4 },
    })).toEqual({
      stage: 'home',
      targetId: 'blue-home',
      target: { x: -400, y: -100 },
    });
  });

  it('points to the preferred unfinished own build site after depositing', () => {
    const state = input({
      milestones: {
        firstCollectSeconds: 4,
        firstDepositSeconds: 8,
        firstBuildCompleteSeconds: null,
      },
    });
    expect(planFtueCue(state)).toEqual({
      stage: 'building',
      targetId: 'blue-tower',
      target: { x: -350, y: -70 },
    });
  });

  it('stops after first build completion or the 45-second teaching window', () => {
    expect(planFtueCue(input({
      milestones: {
        firstCollectSeconds: 4,
        firstDepositSeconds: 8,
        firstBuildCompleteSeconds: 16,
      },
    }))).toBeNull();
    expect(planFtueCue(input({ elapsedSeconds: 45.01 }))).toBeNull();
  });
});
