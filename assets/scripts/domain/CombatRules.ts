import {
  dropOnDefeat,
  type CarriedInventory,
  type StoredInventory,
} from './ResourceRules';

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export type CombatEntityKind = 'player' | 'soldier' | 'monster' | 'building' | 'core';

export interface CombatEntity {
  readonly id: string;
  readonly teamId: string;
  readonly kind: CombatEntityKind;
  readonly position: Vec2;
  readonly hp: number;
  readonly maxHp: number;
  readonly damageable: boolean;
}

export interface DamageResult {
  readonly target: CombatEntity;
  readonly appliedDamage: number;
  readonly defeated: boolean;
}

export interface PlayerCombatState {
  readonly entity: CombatEntity;
  readonly carried: CarriedInventory;
  readonly stored: StoredInventory;
  readonly consecutiveDefeats: number;
}

export interface RespawnResult {
  readonly eliminated: false;
  readonly respawnDelaySeconds: number;
  readonly dropped: StoredInventory;
  readonly respawnState: PlayerCombatState;
}

function distanceSquared(left: Vec2, right: Vec2): number {
  const x = left.x - right.x;
  const y = left.y - right.y;
  return x * x + y * y;
}

export function selectTarget(
  self: CombatEntity,
  targets: readonly CombatEntity[],
): string | null {
  const candidates = targets.filter(
    (target) =>
      target.id !== self.id &&
      target.teamId !== self.teamId &&
      target.damageable &&
      target.hp > 0,
  );

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((left, right) => {
    const distanceDifference =
      distanceSquared(self.position, left.position) - distanceSquared(self.position, right.position);
    return distanceDifference !== 0 ? distanceDifference : left.id.localeCompare(right.id);
  });
  return candidates[0].id;
}

export function applyDamage(target: CombatEntity, requestedDamage: number): DamageResult {
  if (!Number.isFinite(requestedDamage) || requestedDamage < 0) {
    throw new RangeError(`requestedDamage must be finite and non-negative; received ${requestedDamage}`);
  }
  if (!target.damageable || target.hp <= 0) {
    return { target, appliedDamage: 0, defeated: target.hp <= 0 };
  }

  const appliedDamage = Math.min(target.hp, requestedDamage);
  const nextTarget = { ...target, hp: target.hp - appliedDamage };
  return {
    target: nextTarget,
    appliedDamage,
    defeated: target.hp > 0 && nextTarget.hp === 0,
  };
}

export function resolvePlayerDefeat(player: PlayerCombatState): RespawnResult {
  const resources = dropOnDefeat(player.carried);
  const respawnDelaySeconds = Math.min(8, 4 + player.consecutiveDefeats);
  return {
    eliminated: false,
    respawnDelaySeconds,
    dropped: resources.dropped,
    respawnState: {
      entity: { ...player.entity, hp: player.entity.maxHp },
      carried: resources.carried,
      stored: {
        material: player.stored.material + resources.recovered.material,
        soul: player.stored.soul + resources.recovered.soul,
      },
      consecutiveDefeats: player.consecutiveDefeats + 1,
    },
  };
}

export function isWithinRange(left: Vec2, right: Vec2, range: number): boolean {
  return distanceSquared(left, right) <= range * range;
}

