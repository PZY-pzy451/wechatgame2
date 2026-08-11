import type { MatchRules } from '../domain/MatchRules';
import { MatchPhase } from './MatchPhase';
import { WaveDirector, type MatchTimings } from './WaveDirector';

export interface MatchSnapshot {
  readonly phase: MatchPhase;
  readonly waveNumber: number;
  readonly threatLevel: number;
  readonly remainingSeconds: number;
}

export type MatchSnapshotListener = (snapshot: MatchSnapshot) => void;

export class MatchDirector {
  private readonly waveDirector: WaveDirector;
  private readonly listeners = new Set<MatchSnapshotListener>();
  private snapshot: MatchSnapshot;

  public constructor(
    private readonly rules: MatchRules,
    timings: MatchTimings,
  ) {
    this.waveDirector = new WaveDirector(rules, timings);
    this.snapshot = {
      phase: MatchPhase.Gather,
      waveNumber: 1,
      threatLevel: this.waveDirector.getThreatLevel(1),
      remainingSeconds: rules.gatherSeconds,
    };
  }

  public getSnapshot(): MatchSnapshot {
    return { ...this.snapshot };
  }

  public subscribe(listener: MatchSnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  public finish(): void {
    if (this.snapshot.phase === MatchPhase.Finished) return;
    this.snapshot = { ...this.snapshot, phase: MatchPhase.Finished, remainingSeconds: 0 };
    this.publish();
  }

  public advance(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError(`deltaSeconds must be finite and non-negative; received ${deltaSeconds}`);
    }

    let remainingDelta = deltaSeconds;
    if (this.snapshot.phase === MatchPhase.FinalCollapse || this.snapshot.phase === MatchPhase.Finished) {
      this.snapshot = {
        ...this.snapshot,
        remainingSeconds: Math.max(0, this.snapshot.remainingSeconds - remainingDelta),
      };
      this.publish();
      return;
    }

    while (remainingDelta >= this.snapshot.remainingSeconds) {
      remainingDelta -= this.snapshot.remainingSeconds;
      this.moveToNextPhase();
      if (this.isTerminalClockPhase()) {
        break;
      }
    }

    if (remainingDelta > 0 || deltaSeconds === 0) {
      this.snapshot = {
        ...this.snapshot,
        remainingSeconds: Math.max(0, this.snapshot.remainingSeconds - remainingDelta),
      };
    }
    this.publish();
  }

  private moveToNextPhase(): void {
    switch (this.snapshot.phase) {
      case MatchPhase.Gather:
        this.setPhase(MatchPhase.Warning, this.waveDirector.warningSeconds);
        return;
      case MatchPhase.Warning:
        this.setPhase(MatchPhase.Assault, this.waveDirector.getAssaultSeconds(this.snapshot.waveNumber));
        return;
      case MatchPhase.Assault:
        this.setPhase(
          MatchPhase.GrowthChoice,
          this.waveDirector.getGrowthChoiceSeconds(this.snapshot.waveNumber),
        );
        return;
      case MatchPhase.GrowthChoice:
        if (this.snapshot.waveNumber >= this.rules.waveCount) {
          this.setPhase(MatchPhase.FinalCollapse, this.rules.finalSeconds);
          return;
        }
        this.snapshot = {
          phase: MatchPhase.Gather,
          waveNumber: this.snapshot.waveNumber + 1,
          threatLevel: this.waveDirector.getThreatLevel(this.snapshot.waveNumber + 1),
          remainingSeconds: this.rules.gatherSeconds,
        };
        return;
      case MatchPhase.FinalCollapse:
      case MatchPhase.Finished:
        return;
    }
  }

  private setPhase(phase: MatchPhase, remainingSeconds: number): void {
    this.snapshot = { ...this.snapshot, phase, remainingSeconds };
  }

  private isTerminalClockPhase(): boolean {
    return this.snapshot.phase === MatchPhase.FinalCollapse || this.snapshot.phase === MatchPhase.Finished;
  }

  private publish(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
