import type { MonsterArchetype } from '../ai/MonsterBrain';

export type StrategicSignalTeamId = 'blue' | 'red' | 'amber' | 'violet';
export type StrategicSignalKind = 'cracked-core' | 'under-siege' | 'loaded-carrier';

export interface StrategicSignal {
  readonly teamId: StrategicSignalTeamId;
  readonly kind: StrategicSignalKind;
  readonly anchor: 'core' | 'player';
}

export interface StrategicSignalPlayer {
  readonly position: { readonly x: number; readonly y: number };
  readonly homePosition: { readonly x: number; readonly y: number };
  readonly coreHp: number;
  readonly maxCoreHp: number;
  readonly carried: {
    readonly material: number;
    readonly soul: number;
    readonly capacity: number;
  };
  readonly eliminated: boolean;
}

export interface StrategicSignalMonster {
  readonly targetTeamId: StrategicSignalTeamId;
  readonly archetype: MonsterArchetype;
  readonly position: { readonly x: number; readonly y: number };
}

export interface StrategicSignalSnapshot {
  readonly teamIds: readonly StrategicSignalTeamId[];
  readonly players: Readonly<Partial<Record<StrategicSignalTeamId, StrategicSignalPlayer>>>;
  readonly monsters: readonly StrategicSignalMonster[];
}

const SIEGE_RADIUS = 180;

export function planStrategicSignals(
  snapshot: StrategicSignalSnapshot,
  localTeamId: StrategicSignalTeamId,
): readonly StrategicSignal[] {
  const signals: StrategicSignal[] = [];
  for (const teamId of snapshot.teamIds) {
    if (teamId === localTeamId) continue;
    const player = snapshot.players[teamId];
    if (player === undefined || player.eliminated) continue;

    if (ratio(player.coreHp, player.maxCoreHp) <= 0.5) {
      signals.push({ teamId, kind: 'cracked-core', anchor: 'core' });
      continue;
    }

    const nearbyAttackers = snapshot.monsters.filter((monster) =>
      monster.targetTeamId === teamId
      && distance(monster.position, player.homePosition) <= SIEGE_RADIUS
    );
    if (
      nearbyAttackers.length >= 3
      || nearbyAttackers.some((monster) => monster.archetype === 'boss' || monster.archetype === 'siege')
    ) {
      signals.push({ teamId, kind: 'under-siege', anchor: 'core' });
      continue;
    }

    const carried = player.carried.material + player.carried.soul;
    if (ratio(carried, player.carried.capacity) >= 0.65) {
      signals.push({ teamId, kind: 'loaded-carrier', anchor: 'player' });
    }
  }
  return signals;
}

function ratio(value: number, maximum: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(maximum) || maximum <= 0) return 0;
  return Math.max(0, value / maximum);
}

function distance(
  left: { readonly x: number; readonly y: number },
  right: { readonly x: number; readonly y: number },
): number {
  return Math.hypot(left.x - right.x, left.y - right.y);
}
