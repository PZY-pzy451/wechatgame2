import {
  isWithinRange,
  selectTarget,
  type CombatEntity,
} from '../domain/CombatRules';

export interface AutoCombatConfig {
  readonly damage: number;
  readonly attackIntervalSeconds: number;
  readonly attackRange: number;
}

export interface AutoAttackIntent {
  readonly targetId: string;
  readonly damage: number;
}

export class AutoCombat {
  private cooldownRemaining = 0;

  public constructor(private readonly config: AutoCombatConfig) {}

  public update(
    deltaSeconds: number,
    self: CombatEntity,
    targets: readonly CombatEntity[],
  ): AutoAttackIntent | null {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError(`deltaSeconds must be finite and non-negative; received ${deltaSeconds}`);
    }
    this.cooldownRemaining = Math.max(0, this.cooldownRemaining - deltaSeconds);
    if (this.cooldownRemaining > 0) {
      return null;
    }

    const inRange = targets.filter((target) =>
      isWithinRange(self.position, target.position, this.config.attackRange),
    );
    const targetId = selectTarget(self, inRange);
    if (targetId === null) {
      return null;
    }

    this.cooldownRemaining = this.config.attackIntervalSeconds;
    return { targetId, damage: this.config.damage };
  }
}

