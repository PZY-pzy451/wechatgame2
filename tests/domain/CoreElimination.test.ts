import { describe, expect, it } from 'vitest';

import {
  canDamageCore,
  resolveCoreDestroyed,
} from '../../assets/scripts/base/BaseCore';
import {
  applyTerritoryUpgrade,
  createTerritory,
} from '../../assets/scripts/base/Territory';
import { resolvePlayerDefeat } from '../../assets/scripts/domain/CombatRules';

describe('core protection and elimination', () => {
  it('protects the core in waves one and two, then unlocks it in wave three', () => {
    expect(canDamageCore(1)).toBe(false);
    expect(canDamageCore(2)).toBe(false);
    expect(canDamageCore(3)).toBe(true);
    expect(canDamageCore(7)).toBe(true);
  });

  it('marks the owner eliminated only when the core is destroyed', () => {
    expect(resolveCoreDestroyed('blue')).toEqual({
      ownerId: 'blue',
      eliminated: true,
      territoryBecomesRuin: true,
      warehouseLootRate: 0.4,
    });

    const heroDefeat = resolvePlayerDefeat({
      entity: {
        id: 'blue-hero',
        teamId: 'blue',
        kind: 'player',
        position: { x: 0, y: 0 },
        hp: 0,
        maxHp: 100,
        damageable: true,
      },
      carried: { material: 0, soul: 0, capacity: 100 },
      stored: { material: 0, soul: 0 },
      consecutiveDefeats: 0,
    });
    expect(heroDefeat.eliminated).toBe(false);
  });
});

describe('territory upgrades', () => {
  it('expands radius and unlocks build slots as persistent visible state', () => {
    const territory = createTerritory(180, 2);
    expect(applyTerritoryUpgrade(territory, 1.12, 1)).toEqual({
      radius: 201.6,
      buildSlots: 3,
      visualTier: 2,
    });
  });
});

