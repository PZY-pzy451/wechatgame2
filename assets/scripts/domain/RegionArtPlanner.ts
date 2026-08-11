import type { AssaultDirection } from '../battle/SpawnDirector';
import { depletionTier, type DepletionTier } from './ResourcePresentationState';

export interface RegionArtPoint {
  readonly x: number;
  readonly y: number;
}

export interface RegionArtInput {
  readonly homes: readonly RegionArtPoint[];
  readonly resources: readonly RegionArtPoint[];
  readonly threatDirections: readonly AssaultDirection[];
}

export interface RegionVisualZone {
  readonly kind: 'safe-home' | 'resource-ecosystem' | 'contested-center';
  readonly position: RegionArtPoint;
  readonly radiusX: number;
  readonly radiusY: number;
}

export interface ThreatGateVisual {
  readonly direction: AssaultDirection;
  readonly position: RegionArtPoint;
  readonly rotationRadians: number;
}

export interface RegionArtPlan {
  readonly zones: readonly RegionVisualZone[];
  readonly threatGates: readonly ThreatGateVisual[];
}

export interface ResourceEcologyPlan {
  readonly tier: DepletionTier;
  readonly satelliteCount: number;
  readonly crackCount: number;
  readonly auraAlpha: number;
}

export function planRegionArt(input: RegionArtInput): RegionArtPlan {
  return {
    zones: [
      ...input.homes.map((position) => ({
        kind: 'safe-home' as const,
        position,
        radiusX: 122,
        radiusY: 82,
      })),
      ...input.resources.map((position) => ({
        kind: 'resource-ecosystem' as const,
        position,
        radiusX: 48,
        radiusY: 31,
      })),
      {
        kind: 'contested-center' as const,
        position: { x: 0, y: 0 },
        radiusX: 126,
        radiusY: 94,
      },
    ],
    threatGates: input.threatDirections.map(threatGateVisual),
  };
}

export function planResourceEcology(remaining: number, maxAmount: number): ResourceEcologyPlan {
  const tier = depletionTier(remaining, maxAmount);
  switch (tier) {
    case 'full': return { tier, satelliteCount: 6, crackCount: 0, auraAlpha: 92 };
    case 'medium': return { tier, satelliteCount: 4, crackCount: 1, auraAlpha: 68 };
    case 'low': return { tier, satelliteCount: 2, crackCount: 2, auraAlpha: 43 };
    case 'empty': return { tier, satelliteCount: 0, crackCount: 4, auraAlpha: 18 };
  }
}

function threatGateVisual(direction: AssaultDirection): ThreatGateVisual {
  switch (direction) {
    case 'north': return {
      direction,
      position: { x: 0, y: 310 },
      rotationRadians: -Math.PI / 2,
    };
    case 'east': return {
      direction,
      position: { x: 570, y: 0 },
      rotationRadians: Math.PI,
    };
    case 'south': return {
      direction,
      position: { x: 0, y: -310 },
      rotationRadians: Math.PI / 2,
    };
    case 'west': return {
      direction,
      position: { x: -570, y: 0 },
      rotationRadians: 0,
    };
  }
}
