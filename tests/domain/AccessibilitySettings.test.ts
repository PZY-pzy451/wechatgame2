import { describe, expect, it } from 'vitest';

import {
  createAccessibilitySettings,
  loadAccessibilitySettings,
  saveAccessibilitySettings,
  toggleAccessibilitySetting,
} from '../../assets/scripts/ui/AccessibilitySettings';

describe('accessibility settings', () => {
  it('keeps routine text off and standard motion on by default', () => {
    expect(createAccessibilitySettings()).toEqual({
      showInteractionText: false,
      reducedMotion: false,
      audioMuted: false,
      musicMuted: false,
      hapticsEnabled: true,
      lowQuality: false,
    });
  });

  it('accepts explicit independent overrides', () => {
    expect(createAccessibilitySettings({ reducedMotion: true })).toEqual({
      showInteractionText: false,
      reducedMotion: true,
      audioMuted: false,
      musicMuted: false,
      hapticsEnabled: true,
      lowQuality: false,
    });
    expect(createAccessibilitySettings({ showInteractionText: true })).toEqual({
      showInteractionText: true,
      reducedMotion: false,
      audioMuted: false,
      musicMuted: false,
      hapticsEnabled: true,
      lowQuality: false,
    });
  });

  it('persists only valid boolean settings and survives damaged storage', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };
    const selected = createAccessibilitySettings({
      audioMuted: true,
      musicMuted: true,
      hapticsEnabled: false,
      lowQuality: true,
    });

    saveAccessibilitySettings(storage, selected);
    expect(loadAccessibilitySettings(storage)).toEqual(selected);

    values.set('shanhai.accessibility.v1', '{broken');
    expect(loadAccessibilitySettings(storage)).toEqual(createAccessibilitySettings());
  });

  it('toggles one visible preference without mutating the previous snapshot', () => {
    const before = createAccessibilitySettings();
    const after = toggleAccessibilitySetting(before, 'reducedMotion');

    expect(after.reducedMotion).toBe(true);
    expect(before.reducedMotion).toBe(false);
    expect(after.audioMuted).toBe(false);
    expect(after.musicMuted).toBe(false);
  });
});
