import { describe, expect, it } from 'vitest';

import {
  FeedbackEventBridge,
  selectFeedbackVoice,
} from '../../assets/scripts/domain/FeedbackEventBridge';
import type { LocalMatchEvent } from '../../assets/scripts/simulation/LocalMatchSimulation';

function collect(serial: number, atSeconds: number): LocalMatchEvent {
  return {
    serial,
    atSeconds,
    code: 'COLLECT',
    teamId: 'blue',
    message: 'collect',
  };
}

describe('feedback event bridge', () => {
  it('throttles repeated low-priority sounds while consuming every serial once', () => {
    const bridge = new FeedbackEventBridge('blue');

    expect(bridge.consume([collect(1, 1), collect(2, 1.05)]).map((cue) => cue.eventSerial))
      .toEqual([1]);
    expect(bridge.consume([collect(1, 1), collect(2, 1.05)])).toEqual([]);
    expect(bridge.consume([collect(3, 1.21)]).map((cue) => cue.eventSerial)).toEqual([3]);
  });

  it('resets cleanly for a restarted match', () => {
    const bridge = new FeedbackEventBridge('blue');
    bridge.consume([collect(1, 1)]);
    bridge.clear();
    expect(bridge.consume([collect(1, 1)])).toHaveLength(1);
  });
});

describe('feedback voice selection', () => {
  const voices = [
    { availableAt: 4, priority: 1, startedAt: 1 },
    { availableAt: 5, priority: 3, startedAt: 2 },
  ] as const;

  it('uses an idle voice before considering steals', () => {
    expect(selectFeedbackVoice(voices, 2, 4.5)).toBe(0);
  });

  it('lets critical feedback steal the oldest lowest-priority voice', () => {
    expect(selectFeedbackVoice(voices, 4, 3)).toBe(0);
  });

  it('drops a low-priority cue instead of cutting an equal or stronger voice', () => {
    expect(selectFeedbackVoice(voices, 1, 3)).toBeNull();
  });
});
