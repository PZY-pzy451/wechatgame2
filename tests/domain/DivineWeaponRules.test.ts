import { describe, expect, it } from 'vitest';

import {
  divineWeaponProfile,
  isEmpoweredWeaponHit,
} from '../../assets/scripts/domain/DivineWeaponRules';

describe('divineWeaponProfile', () => {
  it('changes silhouette and size at every equipment tier', () => {
    expect(divineWeaponProfile(1)).toMatchObject({
      silhouette: 'broken',
      length: 28,
      width: 5,
      cleaveBonus: 0,
    });
    expect(divineWeaponProfile(2)).toMatchObject({ silhouette: 'restored', length: 40 });
    expect(divineWeaponProfile(3)).toMatchObject({ silhouette: 'broad', length: 55 });
    expect(divineWeaponProfile(4)).toMatchObject({
      silhouette: 'realm-blade',
      length: 72,
      width: 16,
      cleaveBonus: 2,
    });
  });

  it('rejects tiers outside the authored four-step progression', () => {
    expect(() => divineWeaponProfile(0)).toThrow(RangeError);
    expect(() => divineWeaponProfile(5)).toThrow(RangeError);
  });
});

describe('isEmpoweredWeaponHit', () => {
  it('empowers every third successful tier-four hit only', () => {
    expect(isEmpoweredWeaponHit(3, 4)).toBe(true);
    expect(isEmpoweredWeaponHit(6, 4)).toBe(true);
    expect(isEmpoweredWeaponHit(2, 4)).toBe(false);
    expect(isEmpoweredWeaponHit(3, 3)).toBe(false);
  });
});
