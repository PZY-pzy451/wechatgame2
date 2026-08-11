import type { MatchRules } from '../domain/MatchRules';

export interface MatchTimings {
  readonly warningSeconds: number;
  readonly growthChoiceSeconds: number;
  readonly firstGrowthChoiceSeconds?: number;
  readonly assaultSecondsByThreat: Readonly<Record<number, number>>;
}

export class WaveDirector {
  public constructor(
    private readonly rules: MatchRules,
    private readonly timings: MatchTimings,
  ) {}

  public getThreatLevel(waveNumber: number): number {
    const threatLevel = this.rules.threatLevels[waveNumber - 1];
    if (threatLevel === undefined) {
      throw new RangeError(`waveNumber ${waveNumber} is outside the configured match`);
    }
    return threatLevel;
  }

  public getAssaultSeconds(waveNumber: number): number {
    const threatLevel = this.getThreatLevel(waveNumber);
    const seconds = this.timings.assaultSecondsByThreat[threatLevel];
    if (!Number.isFinite(seconds) || seconds < 0) {
      throw new Error(`missing assault duration for threat level ${threatLevel}`);
    }
    return seconds;
  }

  public get warningSeconds(): number {
    return this.timings.warningSeconds;
  }

  public getGrowthChoiceSeconds(waveNumber: number): number {
    return waveNumber === 1
      ? this.timings.firstGrowthChoiceSeconds ?? this.timings.growthChoiceSeconds
      : this.timings.growthChoiceSeconds;
  }
}
