export type ActorArtMode = 'graybox' | 'partial' | 'hybrid' | 'full';

export function resolveActorArtMode(
  potentialActorCount: number,
  presentedActorCount: number,
  fallbackAnimationCount: number,
  hybridAnimationCount: number,
): ActorArtMode {
  if (potentialActorCount <= 0 || presentedActorCount <= 0) return 'graybox';
  if (presentedActorCount < potentialActorCount || fallbackAnimationCount > 0) return 'partial';
  if (hybridAnimationCount > 0) return 'hybrid';
  return 'full';
}

export function sortedStringSet(values: ReadonlySet<string>): string[] {
  const result: string[] = [];
  values.forEach((value) => result.push(value));
  result.sort();
  return result;
}
