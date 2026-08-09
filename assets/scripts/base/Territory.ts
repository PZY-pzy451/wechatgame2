export interface TerritoryState {
  readonly radius: number;
  readonly buildSlots: number;
  readonly visualTier: number;
}

function assertPositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a finite positive number; received ${value}`);
  }
}

export function createTerritory(radius: number, buildSlots: number): TerritoryState {
  assertPositive(radius, 'radius');
  if (!Number.isInteger(buildSlots) || buildSlots < 0) {
    throw new RangeError(`buildSlots must be a non-negative integer; received ${buildSlots}`);
  }
  return { radius, buildSlots, visualTier: 1 };
}

export function applyTerritoryUpgrade(
  territory: TerritoryState,
  radiusMultiplier: number,
  buildSlotAdd: number,
): TerritoryState {
  assertPositive(radiusMultiplier, 'radiusMultiplier');
  if (!Number.isInteger(buildSlotAdd) || buildSlotAdd < 0) {
    throw new RangeError(`buildSlotAdd must be a non-negative integer; received ${buildSlotAdd}`);
  }
  return {
    radius: Math.round(territory.radius * radiusMultiplier * 1_000) / 1_000,
    buildSlots: territory.buildSlots + buildSlotAdd,
    visualTier: territory.visualTier + 1,
  };
}

