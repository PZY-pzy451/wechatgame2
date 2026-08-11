import type { GrowthChoice } from './GrowthRules';

export const FIRST_GROWTH_CHOICE_SECONDS = 12;
export const LATER_GROWTH_CHOICE_SECONDS = 8;
export const GROWTH_TIMEOUT_REVEAL_SECONDS = 2;

export function growthChoiceSecondsForWave(waveNumber: number, scale = 1): number {
  if (!Number.isInteger(waveNumber) || waveNumber <= 0) {
    throw new RangeError(`waveNumber must be a positive integer; received ${waveNumber}`);
  }
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new RangeError(`scale must be finite and positive; received ${scale}`);
  }
  return (waveNumber === 1 ? FIRST_GROWTH_CHOICE_SECONDS : LATER_GROWTH_CHOICE_SECONDS) * scale;
}

export function orderGrowthChoicesForPresentation(
  choices: readonly GrowthChoice[],
  rotationSeed: number,
): GrowthChoice[] {
  if (choices.length <= 1) return choices.map((choice) => ({ ...choice }));
  const normalizedSeed = Number.isFinite(rotationSeed) ? Math.floor(rotationSeed) : 0;
  const offset = ((normalizedSeed % choices.length) + choices.length) % choices.length;
  return choices.map((_, index) => ({ ...choices[(index + offset) % choices.length] }));
}

export function selectGrowthTimeoutChoice(
  choices: readonly GrowthChoice[],
): GrowthChoice | null {
  if (choices.length === 0) return null;
  return choices[Math.floor(choices.length / 2)] ?? null;
}

export function shouldRevealGrowthTimeout(
  remainingSeconds: number,
  revealSeconds = GROWTH_TIMEOUT_REVEAL_SECONDS,
): boolean {
  if (!Number.isFinite(remainingSeconds) || !Number.isFinite(revealSeconds)) return false;
  return remainingSeconds >= 0 && remainingSeconds <= Math.max(0, revealSeconds);
}
