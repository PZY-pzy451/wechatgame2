import { describe, expect, it } from 'vitest';

import { AutoCombat } from '../../assets/scripts/combat/AutoCombat';
import {
  applyDamage,
  resolvePlayerDefeat,
  selectTarget,
  type CombatEntity,
  type PlayerCombatState,
} from '../../assets/scripts/domain/CombatRules';
import { integrateMovement } from '../../assets/scripts/player/PlayerController';

const entity = (
  id: string,
  teamId: string,
  x: number,
  hp = 100,
  damageable = true,
): CombatEntity => ({
  id,
  teamId,
  kind: 'player',
  position: { x, y: 0 },
  hp,
  maxHp: 100,
  damageable,
});

describe('selectTarget', () => {
  it('selects the nearest living damageable enemy', () => {
    const self = entity('self', 'blue', 0);
    expect(
      selectTarget(self, [
        entity('ally', 'blue', 1),
        entity('dead', 'red', 2, 0),
        entity('shielded', 'red', 3, 100, false),
        entity('far', 'red', 30),
        entity('near', 'red', 12),
      ]),
    ).toBe('near');
  });

  it('uses stable entity id order when targets are equally distant', () => {
    const self = entity('self', 'blue', 0);
    expect(selectTarget(self, [entity('z-enemy', 'red', 10), entity('a-enemy', 'red', -10)])).toBe(
      'a-enemy',
    );
  });
});

describe('applyDamage', () => {
  it('clamps damage at remaining health and reports a lethal transition', () => {
    expect(applyDamage(entity('target', 'red', 0, 20), 25)).toEqual({
      target: entity('target', 'red', 0, 0),
      appliedDamage: 20,
      defeated: true,
    });
  });
});

describe('resolvePlayerDefeat', () => {
  const player = (consecutiveDefeats = 0): PlayerCombatState => ({
    entity: entity('player', 'blue', 0, 0),
    carried: { material: 11, soul: 7, capacity: 100 },
    stored: { material: 20, soul: 3 },
    consecutiveDefeats,
  });

  it('never eliminates the player and secures the non-dropped resources at home', () => {
    expect(resolvePlayerDefeat(player())).toEqual({
      eliminated: false,
      respawnDelaySeconds: 4,
      dropped: { material: 3, soul: 2 },
      respawnState: {
        entity: entity('player', 'blue', 0, 100),
        carried: { material: 0, soul: 0, capacity: 100 },
        stored: { material: 28, soul: 8 },
        consecutiveDefeats: 1,
      },
    });
  });

  it('keeps repeated-defeat delay fixed at four seconds for one authoritative MVP rule', () => {
    expect(resolvePlayerDefeat(player(2)).respawnDelaySeconds).toBe(4);
    expect(resolvePlayerDefeat(player(20)).respawnDelaySeconds).toBe(4);
  });
});

describe('AutoCombat', () => {
  it('fires immediately at the nearest in-range enemy without attack input', () => {
    const combat = new AutoCombat({ damage: 10, attackIntervalSeconds: 0.9, attackRange: 80 });
    const self = entity('self', 'blue', 0);
    const targets = [entity('far', 'red', 90), entity('near', 'red', 40)];

    expect(combat.update(0, self, targets)).toEqual({ targetId: 'near', damage: 10 });
    expect(combat.update(0.5, self, targets)).toBeNull();
    expect(combat.update(0.4, self, targets)).toEqual({ targetId: 'near', damage: 10 });
  });
});

describe('integrateMovement', () => {
  it('normalizes diagonal joystick intent and applies delta time', () => {
    const next = integrateMovement({ x: 0, y: 0 }, { x: 1, y: 1 }, 240, 1);
    expect(next.x).toBeCloseTo(169.706, 3);
    expect(next.y).toBeCloseTo(169.706, 3);
  });
});
