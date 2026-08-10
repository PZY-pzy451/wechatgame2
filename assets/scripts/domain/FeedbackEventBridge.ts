import type { LocalMatchEvent, TeamId } from '../simulation/LocalMatchSimulation';
import {
  planFeedbackCues,
  type FeedbackCue,
  type FeedbackCueId,
} from './FeedbackCuePlanner';

const COOLDOWN_SECONDS: Readonly<Partial<Record<FeedbackCueId, number>>> = {
  collect: 0.16,
  deposit: 0.12,
  drop: 0.18,
};

export interface FeedbackVoiceState {
  readonly availableAt: number;
  readonly priority: number;
  readonly startedAt: number;
}

export class FeedbackEventBridge {
  private lastSerial = 0;
  private readonly nextAllowedAt = new Map<FeedbackCueId, number>();

  public constructor(private readonly localTeamId: TeamId) {}

  public consume(events: readonly LocalMatchEvent[]): FeedbackCue[] {
    const freshEvents = events.filter((event) => event.serial > this.lastSerial);
    if (freshEvents.length === 0) return [];
    const cues = planFeedbackCues(freshEvents, this.lastSerial, this.localTeamId);
    this.lastSerial = Math.max(...freshEvents.map((event) => event.serial));
    const accepted: FeedbackCue[] = [];
    for (const cue of cues) {
      if (cue.atSeconds + 1e-9 < (this.nextAllowedAt.get(cue.id) ?? 0)) continue;
      accepted.push(cue);
      this.nextAllowedAt.set(cue.id, cue.atSeconds + (COOLDOWN_SECONDS[cue.id] ?? 0));
    }
    return accepted;
  }

  public clear(): void {
    this.lastSerial = 0;
    this.nextAllowedAt.clear();
  }
}

export function selectFeedbackVoice(
  voices: readonly FeedbackVoiceState[],
  incomingPriority: number,
  now: number,
): number | null {
  const idleIndex = voices.findIndex((voice) => voice.availableAt <= now);
  if (idleIndex >= 0) return idleIndex;

  const stealable = voices
    .map((voice, index) => ({ voice, index }))
    .filter(({ voice }) => voice.priority < incomingPriority)
    .sort((left, right) => (
      left.voice.priority - right.voice.priority
      || left.voice.startedAt - right.voice.startedAt
      || left.index - right.index
    ));
  return stealable[0]?.index ?? null;
}
