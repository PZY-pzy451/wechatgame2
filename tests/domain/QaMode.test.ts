import { describe, expect, it } from 'vitest';

import { isQaMode, parseQaOptions } from '../../assets/scripts/domain/QaMode';

describe('QA mode', () => {
  it('requires an explicit query flag before exposing the runtime bridge', () => {
    expect(isQaMode('')).toBe(false);
    expect(isQaMode('?autoplay=1&fast=1')).toBe(false);
    expect(isQaMode('?qa=0')).toBe(false);
    expect(isQaMode('?qa=1')).toBe(true);
  });

  it('ignores every URL-only test option outside explicit QA mode', () => {
    expect(parseQaOptions('?autoplay=1&fast=1&players=4&settings=1&interactionText=1&reducedMotion=1'))
      .toEqual({
        enabled: false,
        autoplay: false,
        fast: false,
        playerCount: 2,
        openSettings: false,
        showInteractionText: false,
        reducedMotion: false,
        paceProfile: 'standard',
      });
  });

  it('accepts test options in QA mode while preserving packaged four-player builds', () => {
    expect(parseQaOptions('?qa=1&autoplay=1&fast=1&players=4&settings=1'))
      .toMatchObject({
        enabled: true,
        autoplay: true,
        fast: true,
        playerCount: 4,
        openSettings: true,
        paceProfile: 'standard',
      });
    expect(parseQaOptions('?qa=1&pace=compact').paceProfile).toBe('compact');
    expect(parseQaOptions('?pace=compact').paceProfile).toBe('standard');
    expect(parseQaOptions('', 4).playerCount).toBe(4);
  });
});
