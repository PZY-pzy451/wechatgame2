import { MAX_SQUAD_VISUAL_MEMBERS } from './SquadFormation';

export interface SquadCombatStats {
  readonly health: number;
  readonly damage: number;
  readonly attackIntervalSeconds: number;
  readonly attackRange: number;
}

const VISUAL_MEMBER_TIERS = [2, 6, 6, 12, 12, 20] as const;

export function visualMemberCountForArmyLevel(level: number): number {
  if (!Number.isInteger(level) || level < 0 || level >= VISUAL_MEMBER_TIERS.length) {
    throw new RangeError(`army level must be an integer from 0 to 5; received ${level}`);
  }
  return VISUAL_MEMBER_TIERS[level];
}

export class VisualMemberPool<T> {
  private readonly active: T[] = [];
  private readonly inactive: T[] = [];
  private totalCreated = 0;

  public constructor(private readonly factory: () => T) {}

  public get activeMembers(): readonly T[] {
    return this.active;
  }

  public get inactiveCount(): number {
    return this.inactive.length;
  }

  public get createdCount(): number {
    return this.totalCreated;
  }

  public sync(requestedCount: number): readonly T[] {
    if (!Number.isInteger(requestedCount) || requestedCount < 0) {
      throw new RangeError(`requestedCount must be a non-negative integer; received ${requestedCount}`);
    }
    const targetCount = Math.min(requestedCount, MAX_SQUAD_VISUAL_MEMBERS);

    while (this.active.length > targetCount) {
      this.inactive.push(this.active.pop() as T);
    }
    while (this.active.length < targetCount) {
      const member = this.inactive.pop() ?? this.createMember();
      this.active.push(member);
    }

    return this.active;
  }

  public releaseAll(): void {
    while (this.active.length > 0) {
      this.inactive.push(this.active.pop() as T);
    }
  }

  private createMember(): T {
    this.totalCreated += 1;
    return this.factory();
  }
}

export class Squad<TVisualMember> {
  public readonly decisionAgentCount = 1;
  private armyLevel = 0;

  public constructor(
    public readonly combat: SquadCombatStats,
    private readonly memberPool: VisualMemberPool<TVisualMember>,
  ) {
    this.memberPool.sync(visualMemberCountForArmyLevel(this.armyLevel));
  }

  public get visualMembers(): readonly TVisualMember[] {
    return this.memberPool.activeMembers;
  }

  public get currentArmyLevel(): number {
    return this.armyLevel;
  }

  public setArmyLevel(level: number): void {
    const targetCount = visualMemberCountForArmyLevel(level);
    this.armyLevel = level;
    this.memberPool.sync(targetCount);
  }
}
