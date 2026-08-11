export interface AccessibilitySettings {
  readonly showInteractionText: boolean;
  readonly reducedMotion: boolean;
  readonly audioMuted: boolean;
  readonly musicMuted: boolean;
  readonly hapticsEnabled: boolean;
  readonly lowQuality: boolean;
}

export type AccessibilitySettingKey = keyof AccessibilitySettings;

export interface SettingsStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
}

export const ACCESSIBILITY_STORAGE_KEY = 'shanhai.accessibility.v1';

export function createAccessibilitySettings(
  overrides: Partial<AccessibilitySettings> = {},
): AccessibilitySettings {
  return {
    showInteractionText: overrides.showInteractionText ?? false,
    reducedMotion: overrides.reducedMotion ?? false,
    audioMuted: overrides.audioMuted ?? false,
    musicMuted: overrides.musicMuted ?? false,
    hapticsEnabled: overrides.hapticsEnabled ?? true,
    lowQuality: overrides.lowQuality ?? false,
  };
}

export function loadAccessibilitySettings(storage: Pick<SettingsStorage, 'getItem'>): AccessibilitySettings {
  try {
    const raw = storage.getItem(ACCESSIBILITY_STORAGE_KEY);
    if (raw === null) return createAccessibilitySettings();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return createAccessibilitySettings({
      showInteractionText: booleanOrUndefined(parsed.showInteractionText),
      reducedMotion: booleanOrUndefined(parsed.reducedMotion),
      audioMuted: booleanOrUndefined(parsed.audioMuted),
      musicMuted: booleanOrUndefined(parsed.musicMuted),
      hapticsEnabled: booleanOrUndefined(parsed.hapticsEnabled),
      lowQuality: booleanOrUndefined(parsed.lowQuality),
    });
  } catch {
    return createAccessibilitySettings();
  }
}

export function saveAccessibilitySettings(
  storage: Pick<SettingsStorage, 'setItem'>,
  settings: AccessibilitySettings,
): void {
  storage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify(settings));
}

export function toggleAccessibilitySetting(
  settings: AccessibilitySettings,
  key: AccessibilitySettingKey,
): AccessibilitySettings {
  return createAccessibilitySettings({ ...settings, [key]: !settings[key] });
}

function booleanOrUndefined(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}
