export type AutomaticBuildingLevel = 1 | 2 | 3;

export function automaticBuildingLevelCap(
  waveNumber: number,
  territoryBaseTier: number,
): AutomaticBuildingLevel {
  if (!Number.isInteger(waveNumber) || waveNumber < 1) {
    throw new RangeError(`waveNumber must be a positive integer; received ${waveNumber}`);
  }
  if (!Number.isInteger(territoryBaseTier) || territoryBaseTier < 1 || territoryBaseTier > 3) {
    throw new RangeError(`territoryBaseTier must be an integer from 1 to 3; received ${territoryBaseTier}`);
  }

  const waveCap: AutomaticBuildingLevel = waveNumber >= 4 ? 3 : waveNumber >= 2 ? 2 : 1;
  return Math.max(waveCap, territoryBaseTier) as AutomaticBuildingLevel;
}
