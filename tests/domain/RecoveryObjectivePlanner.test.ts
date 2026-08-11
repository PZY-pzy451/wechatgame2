import { describe, expect, it } from 'vitest';

import { planRecoveryObjective } from '../../assets/scripts/domain/RecoveryObjectivePlanner';

const home = { x: 0, y: 0 };

describe('planRecoveryObjective', () => {
  it('prioritizes a still-existing own defeat drop over construction and safe material', () => {
    const objective = planRecoveryObjective({
      teamId: 'blue',
      homePosition: home,
      resources: [
        {
          id: 'safe-material',
          type: 'material',
          rare: false,
          position: { x: 20, y: 0 },
          remaining: 20,
          sourceKind: 'world',
          droppedByTeamId: null,
        },
        {
          id: 'own-drop',
          type: 'material',
          rare: false,
          position: { x: 80, y: 0 },
          remaining: 8,
          sourceKind: 'defeat-drop',
          droppedByTeamId: 'blue',
        },
      ],
      buildings: [{
        id: 'blue-tower',
        teamId: 'blue',
        position: { x: 30, y: 0 },
        phase: 'funding',
      }],
    });

    expect(objective).toEqual({
      kind: 'reclaim-drop',
      targetId: 'own-drop',
      position: { x: 80, y: 0 },
    });
  });

  it('falls back to the nearest unfinished own defense, then ordinary material', () => {
    const building = planRecoveryObjective({
      teamId: 'blue',
      homePosition: home,
      resources: [],
      buildings: [
        { id: 'enemy', teamId: 'red', position: { x: 5, y: 0 }, phase: 'funding' },
        { id: 'far', teamId: 'blue', position: { x: 80, y: 0 }, phase: 'funding' },
        { id: 'near', teamId: 'blue', position: { x: 40, y: 0 }, phase: 'building' },
      ],
    });
    expect(building?.kind).toBe('repair-line');
    expect(building?.targetId).toBe('near');

    const material = planRecoveryObjective({
      teamId: 'blue',
      homePosition: home,
      resources: [{
        id: 'material',
        type: 'material',
        rare: false,
        position: { x: 50, y: 0 },
        remaining: 10,
        sourceKind: 'world',
        droppedByTeamId: null,
      }],
      buildings: [],
    });
    expect(material?.kind).toBe('safe-material');
    expect(material?.targetId).toBe('material');
  });
});
