import { describe, expect, it } from 'vitest';

import { createMatchRules } from '../../assets/scripts/domain/MatchRules';

describe('createMatchRules', () => {
  it('maps a two-player match to four normalized threat waves', () => {
    expect(createMatchRules(2)).toEqual({
      playerCount: 2,
      waveCount: 4,
      mapScale: 0.65,
      gatherSeconds: 50,
      finalSeconds: 70,
      threatLevels: [1, 3, 5, 7],
    });
  });

  it('maps a four-player match to the five-wave ruleset', () => {
    expect(createMatchRules(4)).toEqual({
      playerCount: 4,
      waveCount: 5,
      mapScale: 0.8,
      gatherSeconds: 60,
      finalSeconds: 80,
      threatLevels: [1, 2, 4, 5, 7],
    });
  });

  it.each([
    [3, 0.8, 5, 55, 80, [1, 2, 4, 5, 7]],
    [5, 0.92, 6, 60, 90, [1, 2, 3, 5, 6, 7]],
    [6, 0.92, 6, 65, 90, [1, 2, 3, 5, 6, 7]],
    [7, 1, 7, 65, 100, [1, 2, 3, 4, 5, 6, 7]],
    [8, 1, 7, 70, 100, [1, 2, 3, 4, 5, 6, 7]],
  ] as const)(
    'maps %i players without losing the final threat tier',
    (playerCount, mapScale, waveCount, gatherSeconds, finalSeconds, threatLevels) => {
      expect(createMatchRules(playerCount)).toEqual({
        playerCount,
        waveCount,
        mapScale,
        gatherSeconds,
        finalSeconds,
        threatLevels,
      });
    },
  );

  it.each([1, 9, 2.5, Number.NaN])('rejects invalid player count %s', (playerCount) => {
    expect(() => createMatchRules(playerCount)).toThrow(RangeError);
  });
});
