export interface EliminationResult {
  readonly ownerId: string;
  readonly eliminated: true;
  readonly territoryBecomesRuin: true;
  readonly warehouseLootRate: 0.4;
}

export function canDamageCore(waveNumber: number): boolean {
  if (!Number.isInteger(waveNumber) || waveNumber < 1) {
    throw new RangeError(`waveNumber must be a positive integer; received ${waveNumber}`);
  }
  return waveNumber >= 3;
}

export function resolveCoreDestroyed(ownerId: string): EliminationResult {
  if (ownerId.length === 0) {
    throw new Error('ownerId is required');
  }
  return {
    ownerId,
    eliminated: true,
    territoryBecomesRuin: true,
    warehouseLootRate: 0.4,
  };
}

