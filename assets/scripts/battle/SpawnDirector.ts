import type { MonsterArchetype } from '../ai/MonsterBrain';

export type AssaultDirection = 'north' | 'east' | 'south' | 'west';

export interface ThreatPreset {
  readonly level: number;
  readonly melee: number;
  readonly ranged: number;
  readonly siege: number;
  readonly elite: number;
  readonly boss: number;
  readonly multiDirection: boolean;
}

export interface SpawnGroup {
  readonly direction: AssaultDirection;
  readonly composition: Readonly<Record<MonsterArchetype, number>>;
  readonly totalCount: number;
}

export interface BossPresentation {
  readonly archetype: 'boss';
  readonly visualScale: number;
  readonly attackPattern: 'world-quake';
  readonly groundHazardRadius: number;
}

export interface SpawnPlan {
  readonly threatLevel: number;
  readonly targetPlayerIds: readonly string[];
  readonly directions: readonly AssaultDirection[];
  readonly groups: readonly SpawnGroup[];
  readonly boss: BossPresentation | null;
}

const PRESETS: Readonly<Record<number, Omit<ThreatPreset, 'level'>>> = {
  1: { melee: 8, ranged: 0, siege: 0, elite: 0, boss: 0, multiDirection: false },
  2: { melee: 14, ranged: 0, siege: 0, elite: 0, boss: 0, multiDirection: false },
  3: { melee: 14, ranged: 5, siege: 0, elite: 0, boss: 0, multiDirection: false },
  4: { melee: 18, ranged: 6, siege: 0, elite: 1, boss: 0, multiDirection: false },
  5: { melee: 20, ranged: 8, siege: 2, elite: 1, boss: 0, multiDirection: false },
  6: { melee: 28, ranged: 10, siege: 3, elite: 2, boss: 0, multiDirection: true },
  7: { melee: 18, ranged: 8, siege: 2, elite: 2, boss: 1, multiDirection: false },
};

const ALL_DIRECTIONS: readonly AssaultDirection[] = ['north', 'east', 'south', 'west'];
const ARCHETYPES: readonly MonsterArchetype[] = ['melee', 'ranged', 'siege', 'elite', 'boss'];

export function getThreatPreset(level: number): ThreatPreset {
  if (!Number.isInteger(level) || level < 1 || level > 7) {
    throw new RangeError(`threat level must be an integer from 1 to 7; received ${level}`);
  }
  return { level, ...PRESETS[level] };
}

function distributeCount(total: number, groupIndex: number, groupCount: number): number {
  const minimum = Math.floor(total / groupCount);
  return minimum + (groupIndex < total % groupCount ? 1 : 0);
}

export function createSpawnPlan(
  threatLevel: number,
  targetPlayerIds: readonly string[],
): SpawnPlan {
  if (targetPlayerIds.length === 0) {
    throw new RangeError('a spawn plan requires at least one target player');
  }
  const preset = getThreatPreset(threatLevel);
  const directions: readonly AssaultDirection[] = preset.multiDirection
    ? ALL_DIRECTIONS
    : threatLevel === 7
      ? ['north', 'south']
      : ['north'];

  const groups = directions.map((direction, groupIndex): SpawnGroup => {
    const composition = Object.fromEntries(
      ARCHETYPES.map((archetype) => [
        archetype,
        distributeCount(preset[archetype], groupIndex, directions.length),
      ]),
    ) as Record<MonsterArchetype, number>;
    return {
      direction,
      composition,
      totalCount: ARCHETYPES.reduce((sum, archetype) => sum + composition[archetype], 0),
    };
  });

  return {
    threatLevel,
    targetPlayerIds: [...targetPlayerIds],
    directions: [...directions],
    groups,
    boss:
      preset.boss > 0
        ? {
            archetype: 'boss',
            visualScale: 3.4,
            attackPattern: 'world-quake',
            groundHazardRadius: 240,
          }
        : null,
  };
}
