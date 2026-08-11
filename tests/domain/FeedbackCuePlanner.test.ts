import { describe, expect, it } from 'vitest';

import { planFeedbackCues } from '../../assets/scripts/domain/FeedbackCuePlanner';
import type { LocalMatchEvent, MatchEventCode } from '../../assets/scripts/simulation/LocalMatchSimulation';

function event(
  serial: number,
  code: MatchEventCode,
  teamId?: LocalMatchEvent['teamId'],
): LocalMatchEvent {
  return { serial, atSeconds: serial * 0.1, code, teamId, message: code };
}

describe('feedback cue planner', () => {
  it('maps the core loop to distinct prioritized sound and haptic cues', () => {
    const cues = planFeedbackCues([
      event(1, 'COLLECT', 'blue'),
      event(2, 'DEPOSIT', 'blue'),
      event(3, 'BUILD_COMPLETE', 'blue'),
      event(4, 'WAVE_WARNING'),
      event(5, 'WAVE_SPAWN'),
      event(6, 'PLAYER_DEFEATED', 'blue'),
      event(7, 'CORE_DESTROYED', 'red'),
      event(8, 'FINAL_PRESSURE'),
      event(9, 'CORE_DAMAGED', 'blue'),
      event(10, 'FORM_STAGE_UP', 'blue'),
    ], 0, 'blue');

    expect(cues.map((cue) => cue.id)).toEqual([
      'collect',
      'deposit',
      'build-complete',
      'warning',
      'wave',
      'defeat',
      'core-destroyed',
      'final-pressure',
      'core-damaged',
      'growth',
    ]);
    expect(cues.find((cue) => cue.id === 'collect')).toMatchObject({
      priority: 1,
      haptic: null,
    });
    expect(cues.find((cue) => cue.id === 'warning')).toMatchObject({
      priority: 4,
      haptic: 'medium',
    });
    expect(cues.find((cue) => cue.id === 'core-destroyed')).toMatchObject({
      priority: 4,
      haptic: 'heavy',
    });
    expect(cues.find((cue) => cue.id === 'core-damaged')).toMatchObject({
      priority: 3,
      haptic: 'medium',
    });
    expect(cues.at(-1)).toMatchObject({
      id: 'growth',
      priority: 4,
      haptic: 'heavy',
    });
  });

  it('uses local victory/loss cues and ignores already consumed events', () => {
    expect(planFeedbackCues([event(4, 'MATCH_FINISHED', 'blue')], 3, 'blue')[0].id)
      .toBe('victory');
    expect(planFeedbackCues([event(4, 'MATCH_FINISHED', 'red')], 3, 'blue')[0].id)
      .toBe('loss');
    expect(planFeedbackCues([event(2, 'WAVE_WARNING')], 2, 'blue')).toEqual([]);
  });

  it('does not sonify high-frequency funding ticks', () => {
    expect(planFeedbackCues([
      event(1, 'BUILD_FUNDED', 'blue'),
      event(2, 'RESOURCE_EXPIRED'),
    ], 0, 'blue')).toEqual([]);
  });
});
