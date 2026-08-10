import type { AssaultDirection } from '../battle/SpawnDirector';
import type { MonsterArchetype } from '../ai/MonsterBrain';

export interface ThreatWarningBeacon {
  readonly direction: AssaultDirection;
  readonly x: number;
  readonly y: number;
  readonly inwardX: number;
  readonly inwardY: number;
  readonly pulseScale: number;
}

export interface ThreatWarningPoint {
  readonly x: number;
  readonly y: number;
}

export interface ThreatSilhouetteStyle {
  readonly shape: 'horned' | 'nozzle' | 'slab' | 'shield' | 'crown';
  readonly scale: number;
}

const BEACON_LAYOUT: Readonly<Record<AssaultDirection, Omit<ThreatWarningBeacon, 'direction' | 'pulseScale'>>> = {
  north: { x: 300, y: 306, inwardX: 0, inwardY: -1 },
  east: { x: 598, y: 0, inwardX: -1, inwardY: 0 },
  south: { x: -300, y: -306, inwardX: 0, inwardY: 1 },
  west: { x: -598, y: 0, inwardX: 1, inwardY: 0 },
};

export function createThreatWarningBeacons(
  directions: readonly AssaultDirection[],
  elapsedSeconds: number,
  reducedMotion: boolean,
): readonly ThreatWarningBeacon[] {
  const pulseScale = reducedMotion ? 1 : 1 + Math.max(0, Math.sin(elapsedSeconds * 8)) * 0.12;
  return directions.map((direction) => ({
    direction,
    ...BEACON_LAYOUT[direction],
    pulseScale,
  }));
}

export function createThreatArrowTriangle(
  beacon: ThreatWarningBeacon,
): readonly [ThreatWarningPoint, ThreatWarningPoint, ThreatWarningPoint] {
  const perpendicularX = -beacon.inwardY;
  const perpendicularY = beacon.inwardX;
  const baseX = beacon.x - beacon.inwardX * 4;
  const baseY = beacon.y - beacon.inwardY * 4;
  return [
    { x: beacon.x + beacon.inwardX * 40, y: beacon.y + beacon.inwardY * 40 },
    { x: baseX - perpendicularX * 18, y: baseY - perpendicularY * 18 },
    { x: baseX + perpendicularX * 18, y: baseY + perpendicularY * 18 },
  ];
}

export function threatSilhouetteStyle(archetype: MonsterArchetype): ThreatSilhouetteStyle {
  switch (archetype) {
    case 'ranged': return { shape: 'nozzle', scale: 1 };
    case 'siege': return { shape: 'slab', scale: 1.25 };
    case 'elite': return { shape: 'shield', scale: 1.2 };
    case 'boss': return { shape: 'crown', scale: 1.55 };
    default: return { shape: 'horned', scale: 1 };
  }
}
