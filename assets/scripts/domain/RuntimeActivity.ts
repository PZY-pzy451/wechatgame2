export function simulationDelta(
  deltaSeconds: number,
  suspended: boolean,
  timeScale = 1,
): number {
  if (
    suspended
    || !Number.isFinite(deltaSeconds)
    || !Number.isFinite(timeScale)
    || timeScale <= 0
  ) return 0;
  return Math.min(0.2, Math.max(0, deltaSeconds)) * timeScale;
}
