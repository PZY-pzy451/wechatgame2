export interface GrowthCombatPoint {
  readonly x: number;
  readonly y: number;
}

export interface GrowthCombatTarget {
  readonly id: string;
  readonly position: GrowthCombatPoint;
  readonly active: boolean;
}

export type GrowthCombatArchetype = 'melee' | 'ranged' | 'siege' | 'elite' | 'boss';

function assertFiniteNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be a finite non-negative number; received ${value}`);
  }
}

export function selectCleaveTargets<T extends GrowthCombatTarget>(
  origin: GrowthCombatPoint,
  targets: readonly T[],
  range: number,
  maximumTargets: number,
): T[] {
  assertFiniteNonNegative(range, 'range');
  if (!Number.isInteger(maximumTargets) || maximumTargets < 1) {
    throw new RangeError(`maximumTargets must be a positive integer; received ${maximumTargets}`);
  }

  return targets
    .filter((target) => target.active && distance(origin, target.position) <= range)
    .sort(
      (left, right) =>
        distance(origin, left.position) - distance(origin, right.position) ||
        left.id.localeCompare(right.id),
    )
    .slice(0, maximumTargets);
}

export function applyGrowthDamageReduction(rawDamage: number, reduction: number): number {
  assertFiniteNonNegative(rawDamage, 'rawDamage');
  if (!Number.isFinite(reduction) || reduction < 0) {
    throw new RangeError(`reduction must be a finite non-negative number; received ${reduction}`);
  }
  return rawDamage * (1 - Math.min(1, reduction));
}

export function calculateSquadDamage(
  damagePerSecond: number,
  eliteMultiplier: number,
  archetype: GrowthCombatArchetype,
  deltaSeconds: number,
): number {
  assertFiniteNonNegative(damagePerSecond, 'damagePerSecond');
  assertFiniteNonNegative(eliteMultiplier, 'eliteMultiplier');
  assertFiniteNonNegative(deltaSeconds, 'deltaSeconds');
  const specialization = archetype === 'elite' || archetype === 'boss' ? eliteMultiplier : 1;
  return damagePerSecond * specialization * deltaSeconds;
}

export function repairCore(
  currentHp: number,
  maximumHp: number,
  repairPerSecond: number,
  deltaSeconds: number,
  underAttack: boolean,
): number {
  assertFiniteNonNegative(currentHp, 'currentHp');
  assertFiniteNonNegative(maximumHp, 'maximumHp');
  assertFiniteNonNegative(repairPerSecond, 'repairPerSecond');
  assertFiniteNonNegative(deltaSeconds, 'deltaSeconds');
  if (currentHp > maximumHp) {
    throw new RangeError(`currentHp cannot exceed maximumHp; received ${currentHp}/${maximumHp}`);
  }
  if (underAttack || repairPerSecond === 0) return currentHp;
  return Math.min(maximumHp, currentHp + repairPerSecond * deltaSeconds);
}

function distance(left: GrowthCombatPoint, right: GrowthCombatPoint): number {
  return Math.hypot(left.x - right.x, left.y - right.y);
}
