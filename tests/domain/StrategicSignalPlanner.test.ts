import { describe, expect, it } from 'vitest';

import { planStrategicSignals } from '../../assets/scripts/domain/StrategicSignalPlanner';

describe('StrategicSignalPlanner', () => {
  it('uses one highest-priority signal per living enemy without exposing exact values', () => {
    const snapshot = fixture();
    snapshot.players.red.coreHp = 300;
    snapshot.players.red.carried.material = 65;
    snapshot.monsters.push(...nearbyMonsters('red', 3));

    const signals = planStrategicSignals(snapshot, 'blue');

    expect(signals).toEqual([{ teamId: 'red', kind: 'cracked-core', anchor: 'core' }]);
    expect(Object.keys(signals[0])).toEqual(['teamId', 'kind', 'anchor']);
  });

  it('shows siege pressure for three nearby monsters or one nearby boss/siege', () => {
    const crowded = fixture();
    crowded.monsters.push(...nearbyMonsters('red', 3));
    expect(planStrategicSignals(crowded, 'blue')).toContainEqual({
      teamId: 'red', kind: 'under-siege', anchor: 'core',
    });

    const boss = fixture();
    boss.monsters.push({
      targetTeamId: 'red', archetype: 'boss', position: { x: 420, y: 120 },
    });
    expect(planStrategicSignals(boss, 'blue')).toContainEqual({
      teamId: 'red', kind: 'under-siege', anchor: 'core',
    });
  });

  it('marks a 65%-full carrier, but filters local and eliminated players', () => {
    const snapshot = fixture();
    snapshot.players.red.carried.material = 65;
    snapshot.players.amber.eliminated = true;
    snapshot.players.amber.carried.material = 100;
    snapshot.players.blue.carried.material = 100;

    expect(planStrategicSignals(snapshot, 'blue')).toEqual([
      { teamId: 'red', kind: 'loaded-carrier', anchor: 'player' },
    ]);
  });
});

type MutableFixture = ReturnType<typeof fixture>;

function fixture() {
  const player = (x: number, y: number) => ({
    position: { x, y },
    homePosition: { x, y },
    coreHp: 600,
    maxCoreHp: 600,
    carried: { material: 0, soul: 0, capacity: 100 },
    eliminated: false,
  });
  return {
    teamIds: ['blue', 'red', 'amber'] as const,
    players: {
      blue: player(-445, -135),
      red: player(445, 135),
      amber: player(-445, 135),
    },
    monsters: [] as Array<{
      targetTeamId: 'blue' | 'red' | 'amber';
      archetype: 'melee' | 'ranged' | 'siege' | 'elite' | 'boss';
      position: { x: number; y: number };
    }>,
  };
}

function nearbyMonsters(teamId: 'red', count: number): MutableFixture['monsters'] {
  return Array.from({ length: count }, (_, index) => ({
    targetTeamId: teamId,
    archetype: 'melee' as const,
    position: { x: 420 + index * 4, y: 120 },
  }));
}
