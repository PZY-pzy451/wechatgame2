export interface AccessibilitySettings {
  readonly showInteractionText: boolean;
  readonly reducedMotion: boolean;
}

export function createAccessibilitySettings(
  overrides: Partial<AccessibilitySettings> = {},
): AccessibilitySettings {
  return {
    showInteractionText: overrides.showInteractionText ?? false,
    reducedMotion: overrides.reducedMotion ?? false,
  };
}
