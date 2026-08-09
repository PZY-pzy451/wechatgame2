import { describe, expect, it } from 'vitest';

import { createAccessibilitySettings } from '../../assets/scripts/ui/AccessibilitySettings';

describe('accessibility settings', () => {
  it('keeps routine text off and standard motion on by default', () => {
    expect(createAccessibilitySettings()).toEqual({
      showInteractionText: false,
      reducedMotion: false,
    });
  });

  it('accepts explicit independent overrides', () => {
    expect(createAccessibilitySettings({ reducedMotion: true })).toEqual({
      showInteractionText: false,
      reducedMotion: true,
    });
    expect(createAccessibilitySettings({ showInteractionText: true })).toEqual({
      showInteractionText: true,
      reducedMotion: false,
    });
  });
});
