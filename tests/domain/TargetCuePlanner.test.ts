import { describe, expect, it } from 'vitest';

import { planTargetCues, type TargetCueWorld } from '../../assets/scripts/domain/TargetCuePlanner';

function world(): TargetCueWorld {
  return {
    players: [
      {
        id: 'blue',
        position: { x: -40, y: 0 },
        homePosition: { x: -120, y: 0 },
        eliminated: false,
        respawnRemaining: 0,
        combatTargetId: 'monster-1',
        botIntentTargetId: null,
      },
      {
        id: 'red',
        position: { x: 40, y: 0 },
        homePosition: { x: 120, y: 0 },
        eliminated: false,
        respawnRemaining: 0,
        combatTargetId: 'blue',
        botIntentTargetId: 'blue',
      },
    ],
    monsters: [
      {
        id: 'monster-1',
        position: { x: 0, y: 20 },
        hp: 20,
        targetTeamId: 'blue',
        targetKind: 'core',
        targetId: 'blue-core',
      },
    ],
    buildings: [],
  };
}

describe('planTargetCues', () => {
  it('returns one local target, one hostile aggro, and one monster aggro in stable priority', () => {
    const cues = planTargetCues(world(), 'blue');

    expect(cues.map(({ kind }) => kind)).toEqual([
      'local-target',
      'enemy-aggro',
      'monster-aggro',
    ]);
    expect(cues.map(({ shape }) => shape)).toEqual([
      'solid-crescent',
      'notched-horns',
      'beast-eye',
    ]);
    expect(cues[0]).toMatchObject({ sourceId: 'blue', targetId: 'monster-1' });
    expect(cues[1]).toMatchObject({ sourceId: 'red', targetId: 'blue' });
    expect(cues[2]).toMatchObject({ sourceId: 'monster-1', targetId: 'blue-core', targetKind: 'core' });
  });

  it('stays bounded and omits stale or dead targets', () => {
    const baseline = world();
    const empty: TargetCueWorld = {
      players: [
        { ...baseline.players[0], combatTargetId: 'missing' },
        { ...baseline.players[1], eliminated: true },
      ],
      monsters: [{ ...baseline.monsters[0], hp: 0 }],
      buildings: [],
    };

    expect(planTargetCues(empty, 'blue')).toEqual([]);
  });
});
