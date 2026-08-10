export interface CatchupContender {
  readonly teamId: string;
  readonly growthLevels: number;
  readonly completedBuildingLevels: number;
  readonly coreHp: number;
  readonly maxCoreHp: number;
  readonly eliminated: boolean;
}

export type CatchupReason = 'growth' | 'core' | 'growth-and-core' | null;

export interface CatchupState {
  readonly active: boolean;
  readonly gatherMultiplier: 1 | 1.15;
  readonly reason: CatchupReason;
}

const INACTIVE: CatchupState = {
  active: false,
  gatherMultiplier: 1,
  reason: null,
};

function progressScore(contender: CatchupContender): number {
  return Math.max(0, contender.growthLevels) + Math.max(0, contender.completedBuildingLevels);
}

function coreRatio(contender: CatchupContender): number {
  if (!Number.isFinite(contender.maxCoreHp) || contender.maxCoreHp <= 0) return 0;
  return Math.max(0, Math.min(1, contender.coreHp / contender.maxCoreHp));
}

export function deriveCatchupState(
  contenders: readonly CatchupContender[],
  teamId: string,
): CatchupState {
  const activeContenders = contenders.filter((contender) => !contender.eliminated);
  const current = activeContenders.find((contender) => contender.teamId === teamId);
  if (current === undefined || activeContenders.length < 2) return INACTIVE;

  const leaderProgress = Math.max(...activeContenders.map(progressScore));
  const leaderCoreRatio = Math.max(...activeContenders.map(coreRatio));
  const growthBehind = leaderProgress - progressScore(current) >= 2;
  const coreBehind = leaderCoreRatio - coreRatio(current) + 1e-9 >= 0.3;
  if (!growthBehind && !coreBehind) return INACTIVE;

  return {
    active: true,
    gatherMultiplier: 1.15,
    reason: growthBehind && coreBehind
      ? 'growth-and-core'
      : growthBehind ? 'growth' : 'core',
  };
}
