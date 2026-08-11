export interface BotAssaultEnemy {
  readonly id: string;
  readonly coreHp: number;
  readonly maxCoreHp: number;
  readonly eliminated: boolean;
}

export interface BotAssaultStrategyInput {
  readonly personality: 'economy' | 'raider';
  readonly ownCoreHp: number;
  readonly ownMaxCoreHp: number;
  readonly carriedAmount: number;
  readonly carryCapacity: number;
  readonly enemies: readonly BotAssaultEnemy[];
}

export type BotAssaultIntent =
  | { readonly action: 'defend' }
  | { readonly action: 'raid'; readonly targetId: string };

export const RAID_CORE_HEALTH_RATIO = 0.9;

function ratio(value: number, maximum: number): number {
  if (!Number.isFinite(maximum) || maximum <= 0) return 0;
  return Math.max(0, Math.min(1, value / maximum));
}

export function chooseAssaultBotIntent(input: BotAssaultStrategyInput): BotAssaultIntent {
  if (input.personality === 'economy') return { action: 'defend' };
  if (ratio(input.ownCoreHp, input.ownMaxCoreHp) < 0.65) return { action: 'defend' };
  if (ratio(input.carriedAmount, input.carryCapacity) > 0.35) return { action: 'defend' };

  const target = input.enemies
    .filter((enemy) =>
      !enemy.eliminated
      && ratio(enemy.coreHp, enemy.maxCoreHp) <= RAID_CORE_HEALTH_RATIO
    )
    .sort((left, right) =>
      ratio(left.coreHp, left.maxCoreHp) - ratio(right.coreHp, right.maxCoreHp)
      || left.id.localeCompare(right.id)
    )[0];
  return target === undefined
    ? { action: 'defend' }
    : { action: 'raid', targetId: target.id };
}
