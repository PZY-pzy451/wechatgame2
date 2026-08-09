import { planVisualCues, type VisualCue } from '../../domain/VisualCuePlanner';
import type { LocalMatchSnapshot } from '../../simulation/LocalMatchSimulation';

const BATCH_WINDOW_SECONDS = 0.1;
const MAX_ACTIVE_CUES = 32;

export class VisualEventBridge {
  private readonly activeCues: VisualCue[] = [];
  private lastSerial = 0;

  public consume(snapshot: LocalMatchSnapshot, now: number): readonly VisualCue[] {
    for (let index = this.activeCues.length - 1; index >= 0; index -= 1) {
      const cue = this.activeCues[index];
      if (now > cue.startedAt + cue.duration) this.activeCues.splice(index, 1);
    }

    const ready = snapshot.events.filter(
      (event) => event.serial > this.lastSerial
        && event.atSeconds <= now - BATCH_WINDOW_SECONDS + 1e-9,
    );
    if (ready.length === 0) return this.activeCues;

    this.activeCues.push(...planVisualCues(ready, this.lastSerial));
    this.lastSerial = ready[ready.length - 1].serial;
    if (this.activeCues.length > MAX_ACTIVE_CUES) {
      this.activeCues.splice(0, this.activeCues.length - MAX_ACTIVE_CUES);
    }
    return this.activeCues;
  }

  public get activeCueCount(): number {
    return this.activeCues.length;
  }

  public clear(): void {
    this.activeCues.length = 0;
    this.lastSerial = 0;
  }
}
