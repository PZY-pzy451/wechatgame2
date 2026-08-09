export type MonsterArchetype = 'melee' | 'ranged' | 'siege' | 'elite' | 'boss';
export type MonsterTargetKind = 'hero' | 'squad' | 'tower' | 'wall' | 'core';

export interface MonsterTarget {
  readonly id: string;
  readonly kind: MonsterTargetKind;
  readonly distance: number;
  readonly eliminated: boolean;
}

const TARGET_PRIORITY: Readonly<Record<MonsterArchetype, readonly MonsterTargetKind[]>> = {
  melee: ['hero', 'squad', 'tower', 'wall', 'core'],
  ranged: ['hero', 'squad', 'tower', 'wall', 'core'],
  siege: ['wall', 'tower', 'core', 'squad', 'hero'],
  elite: ['squad', 'hero', 'tower', 'wall', 'core'],
  boss: ['core', 'wall', 'tower', 'squad', 'hero'],
};

export class MonsterBrain {
  public constructor(public readonly archetype: MonsterArchetype) {}

  public recommendedThinkInterval(distanceToRelevantCombat: number): number {
    if (!Number.isFinite(distanceToRelevantCombat) || distanceToRelevantCombat < 0) {
      throw new RangeError('distanceToRelevantCombat must be finite and non-negative');
    }
    return distanceToRelevantCombat <= 180 ? 0.1 : 0.5;
  }

  public selectTarget(targets: readonly MonsterTarget[]): MonsterTarget | null {
    const priorities = TARGET_PRIORITY[this.archetype];
    const valid = targets.filter(
      (target) => !target.eliminated && Number.isFinite(target.distance) && target.distance >= 0,
    );

    for (const kind of priorities) {
      const closest = valid
        .filter((target) => target.kind === kind)
        .sort((left, right) => left.distance - right.distance || left.id.localeCompare(right.id))[0];
      if (closest) return closest;
    }
    return null;
  }
}
