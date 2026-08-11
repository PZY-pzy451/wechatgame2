export type MonsterTargetTeamId = 'blue' | 'red' | 'amber' | 'violet';

/**
 * Assigns one global wave ordinal to an active team.
 *
 * The seed rotates which team receives ordinal zero, while the ordinal keeps
 * every complete cycle perfectly even. Callers must not restart the ordinal
 * for each archetype, otherwise single-count elites and bosses regain a bias.
 */
export function allocateMonsterTarget(
  seed: number,
  ordinal: number,
  activeTeamIds: readonly MonsterTargetTeamId[],
): MonsterTargetTeamId {
  if (!Number.isFinite(seed)) {
    throw new RangeError(`seed must be finite; received ${seed}`);
  }
  if (!Number.isInteger(ordinal) || ordinal < 0) {
    throw new RangeError(`ordinal must be a non-negative integer; received ${ordinal}`);
  }
  if (activeTeamIds.length === 0) {
    throw new RangeError('activeTeamIds must contain at least one team');
  }

  const index = positiveModulo(Math.trunc(seed) + ordinal, activeTeamIds.length);
  return activeTeamIds[index];
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
