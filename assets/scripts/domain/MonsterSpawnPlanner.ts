import type { MonsterArchetype } from '../ai/MonsterBrain';
import type { AssaultDirection } from '../battle/SpawnDirector';

export interface MonsterSpawnPoint {
  readonly x: number;
  readonly y: number;
}

export function planMonsterSpawnPosition(
  direction: AssaultDirection,
  archetype: MonsterArchetype,
  index: number,
  count: number,
): MonsterSpawnPoint {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError(`count must be a positive integer; received ${count}`);
  }
  if (!Number.isInteger(index) || index < 0 || index >= count) {
    throw new RangeError(`index must be an integer inside the formation; received ${index}`);
  }
  const offset = (index - (count - 1) / 2) * 18;
  if (archetype === 'boss') {
    switch (direction) {
      case 'north': return { x: offset, y: 80 };
      case 'south': return { x: offset, y: -80 };
      case 'east': return { x: 430, y: offset };
      case 'west': return { x: -430, y: offset };
    }
  }
  switch (direction) {
    case 'north': return { x: clamp(offset, -520, 520), y: 285 };
    case 'south': return { x: clamp(offset, -520, 520), y: -300 };
    case 'east': return { x: 610, y: clamp(offset, -230, 210) };
    case 'west': return { x: -610, y: clamp(offset, -230, 210) };
  }
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
