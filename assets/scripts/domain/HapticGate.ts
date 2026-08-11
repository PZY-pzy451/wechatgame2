export function canDispatchHaptic(
  enabled: boolean,
  unlockedByPlayerGesture: boolean,
  suspended: boolean,
): boolean {
  return enabled && unlockedByPlayerGesture && !suspended;
}
