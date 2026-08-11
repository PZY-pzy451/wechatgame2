export type PaceProfile = 'standard' | 'compact';

export function paceProfileScale(profile: PaceProfile): number {
  return profile === 'compact' ? 0.72 : 1;
}

export function parseQaPaceProfile(
  value: string | null | undefined,
  qaEnabled: boolean,
): PaceProfile {
  return qaEnabled && value === 'compact' ? 'compact' : 'standard';
}
