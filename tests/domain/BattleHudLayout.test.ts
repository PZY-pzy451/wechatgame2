import { describe, expect, it } from 'vitest';

import {
  BATTLE_HUD_LAYOUT,
  hudRectInsideSafeArea,
  hudRectsOverlap,
} from '../../assets/scripts/domain/BattleHudLayout';

describe('BattleHudLayout', () => {
  it('keeps retreat, skill and minimap separated by the required gap', () => {
    const { context, retreat, skill, minimap, minimumGap } = BATTLE_HUD_LAYOUT;

    expect(hudRectsOverlap(context, retreat, minimumGap)).toBe(false);
    expect(hudRectsOverlap(retreat, skill, minimumGap)).toBe(false);
    expect(hudRectsOverlap(skill, minimap, minimumGap)).toBe(false);
    expect(hudRectsOverlap(retreat, minimap, minimumGap)).toBe(false);
  });

  it('keeps every HUD element inside the 36-unit safe area', () => {
    for (const rect of [
      BATTLE_HUD_LAYOUT.retreat,
      BATTLE_HUD_LAYOUT.skill,
      BATTLE_HUD_LAYOUT.minimap,
      BATTLE_HUD_LAYOUT.context,
      BATTLE_HUD_LAYOUT.settings,
    ]) {
      expect(hudRectInsideSafeArea(rect)).toBe(true);
    }

    for (const rect of [
      BATTLE_HUD_LAYOUT.retreat,
      BATTLE_HUD_LAYOUT.skill,
      BATTLE_HUD_LAYOUT.minimap,
      BATTLE_HUD_LAYOUT.settings,
    ]) {
      expect(rect.width).toBeGreaterThanOrEqual(48);
      expect(rect.height).toBeGreaterThanOrEqual(48);
    }
  });

  it('rejects a rectangle whose right edge leaves the safe area', () => {
    expect(hudRectInsideSafeArea({
      centerX: 590,
      centerY: 0,
      width: 48,
      height: 48,
    })).toBe(false);
  });
});
