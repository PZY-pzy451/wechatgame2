export interface MatchRules {
  readonly playerCount: number;
  readonly waveCount: number;
  readonly mapScale: number;
  readonly gatherSeconds: number;
  readonly finalSeconds: number;
  readonly threatLevels: readonly number[];
}

type MatchRulePreset = Omit<MatchRules, 'playerCount'>;

const PRESETS: Readonly<Record<number, MatchRulePreset>> = {
  2: { mapScale: 0.65, waveCount: 4, gatherSeconds: 50, finalSeconds: 70, threatLevels: [1, 3, 5, 7] },
  3: { mapScale: 0.8, waveCount: 5, gatherSeconds: 55, finalSeconds: 80, threatLevels: [1, 2, 4, 5, 7] },
  4: { mapScale: 0.8, waveCount: 5, gatherSeconds: 60, finalSeconds: 80, threatLevels: [1, 2, 4, 5, 7] },
  5: { mapScale: 0.92, waveCount: 6, gatherSeconds: 60, finalSeconds: 90, threatLevels: [1, 2, 3, 5, 6, 7] },
  6: { mapScale: 0.92, waveCount: 6, gatherSeconds: 65, finalSeconds: 90, threatLevels: [1, 2, 3, 5, 6, 7] },
  7: { mapScale: 1, waveCount: 7, gatherSeconds: 65, finalSeconds: 100, threatLevels: [1, 2, 3, 4, 5, 6, 7] },
  8: { mapScale: 1, waveCount: 7, gatherSeconds: 70, finalSeconds: 100, threatLevels: [1, 2, 3, 4, 5, 6, 7] },
};

export function createMatchRules(playerCount: number): MatchRules {
  if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 8) {
    throw new RangeError(`playerCount must be an integer from 2 to 8; received ${playerCount}`);
  }

  const preset = PRESETS[playerCount];
  return {
    playerCount,
    ...preset,
    threatLevels: [...preset.threatLevels],
  };
}

