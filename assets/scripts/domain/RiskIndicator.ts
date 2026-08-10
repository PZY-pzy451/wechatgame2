export type RiskSeverity = 'empty' | 'safe' | 'caution' | 'danger';

export interface RiskIndicatorInput {
  readonly carriedAmount: number;
  readonly capacity: number;
  readonly distanceToHome: number;
  readonly remainingSeconds: number;
  readonly moveSpeed?: number;
  readonly depositRadius?: number;
  readonly dropRate?: number;
  readonly safetySeconds?: number;
}

export interface RiskIndicator {
  readonly droppedAmount: number;
  readonly returnSeconds: number;
  readonly severity: RiskSeverity;
}

function finiteNonNegative(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : fallback;
}

export function deriveRiskIndicator(input: RiskIndicatorInput): RiskIndicator {
  const carriedAmount = finiteNonNegative(input.carriedAmount, 0);
  const capacity = Math.max(1, finiteNonNegative(input.capacity, 1));
  const distanceToHome = finiteNonNegative(input.distanceToHome, 0);
  const moveSpeed = Math.max(1, finiteNonNegative(input.moveSpeed ?? 215, 215));
  const depositRadius = finiteNonNegative(input.depositRadius ?? 108, 108);
  const dropRate = Math.min(1, finiteNonNegative(input.dropRate ?? 0.35, 0.35));
  const safetySeconds = finiteNonNegative(input.safetySeconds ?? 1.5, 1.5);
  const remainingSeconds = finiteNonNegative(input.remainingSeconds, 0);
  const rawReturnSeconds = Math.max(0, distanceToHome - depositRadius) / moveSpeed;
  const returnSeconds = Math.round(rawReturnSeconds * 10) / 10;
  const droppedAmount = Math.floor(carriedAmount * dropRate);

  if (carriedAmount <= 0) return { droppedAmount: 0, returnSeconds, severity: 'empty' };
  if (remainingSeconds <= rawReturnSeconds + safetySeconds) {
    return { droppedAmount, returnSeconds, severity: 'danger' };
  }
  if (carriedAmount / capacity >= 0.7 || remainingSeconds <= rawReturnSeconds + 6) {
    return { droppedAmount, returnSeconds, severity: 'caution' };
  }
  return { droppedAmount, returnSeconds, severity: 'safe' };
}
