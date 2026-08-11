export type DivineWeaponTier = 1 | 2 | 3 | 4;
export type DivineWeaponSilhouette = 'broken' | 'restored' | 'broad' | 'realm-blade';

export interface DivineWeaponProfile {
  readonly tier: DivineWeaponTier;
  readonly silhouette: DivineWeaponSilhouette;
  readonly length: number;
  readonly width: number;
  readonly trailAlpha: number;
  readonly arcDegrees: number;
  readonly cleaveBonus: number;
}

const PROFILES: Readonly<Record<DivineWeaponTier, DivineWeaponProfile>> = {
  1: { tier: 1, silhouette: 'broken', length: 28, width: 5, trailAlpha: 0, arcDegrees: 62, cleaveBonus: 0 },
  2: { tier: 2, silhouette: 'restored', length: 40, width: 7, trailAlpha: 0.24, arcDegrees: 74, cleaveBonus: 0 },
  3: { tier: 3, silhouette: 'broad', length: 55, width: 11, trailAlpha: 0.48, arcDegrees: 96, cleaveBonus: 0 },
  4: { tier: 4, silhouette: 'realm-blade', length: 72, width: 16, trailAlpha: 0.78, arcDegrees: 132, cleaveBonus: 2 },
};

export function divineWeaponProfile(tier: number): DivineWeaponProfile {
  if (!Number.isInteger(tier) || tier < 1 || tier > 4) {
    throw new RangeError(`weapon tier must be an integer from 1 to 4; received ${tier}`);
  }
  return PROFILES[tier as DivineWeaponTier];
}

export function isEmpoweredWeaponHit(sequence: number, tier: number): boolean {
  if (!Number.isInteger(sequence) || sequence < 0) {
    throw new RangeError(`attack sequence must be a non-negative integer; received ${sequence}`);
  }
  divineWeaponProfile(tier);
  return tier === 4 && sequence > 0 && sequence % 3 === 0;
}
