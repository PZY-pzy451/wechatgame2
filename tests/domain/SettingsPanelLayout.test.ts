import { describe, expect, it } from 'vitest';

import { SETTINGS_PANEL_LAYOUT } from '../../assets/scripts/ui/SettingsPanelLayout';

describe('settings panel layout', () => {
  it('keeps the completion action fully inside the panel boundary', () => {
    const panelBottom = SETTINGS_PANEL_LAYOUT.panelY - SETTINGS_PANEL_LAYOUT.panelHeight / 2;
    const buttonBottom = SETTINGS_PANEL_LAYOUT.closeY - SETTINGS_PANEL_LAYOUT.closeHeight / 2;
    const buttonTop = SETTINGS_PANEL_LAYOUT.closeY + SETTINGS_PANEL_LAYOUT.closeHeight / 2;
    const lastRowBottom = SETTINGS_PANEL_LAYOUT.firstRowY
      - SETTINGS_PANEL_LAYOUT.rowGap * (SETTINGS_PANEL_LAYOUT.rowCount - 1)
      - SETTINGS_PANEL_LAYOUT.rowHeight / 2;

    expect(buttonBottom).toBeGreaterThanOrEqual(panelBottom + 6);
    expect(buttonTop).toBeLessThan(lastRowBottom - 8);
  });
});
