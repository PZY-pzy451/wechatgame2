import { describe, expect, it } from 'vitest';
import {
  createPlaytestTelemetry,
  recordPlaytestEvent,
  snapshotPlaytestTelemetry,
  type PlaytestTelemetryEvent,
} from '../../assets/scripts/domain/PlaytestTelemetry';

function event(
  code: string,
  atSeconds: number,
  teamId?: 'blue' | 'red' | 'amber' | 'violet',
  value?: number,
): PlaytestTelemetryEvent {
  return { code, atSeconds, teamId, value };
}

describe('PlaytestTelemetry', () => {
  it('keeps fixed team keys and records only the first milestone timestamp', () => {
    const initial = createPlaytestTelemetry(['blue', 'red']);
    const afterFirst = recordPlaytestEvent(initial, event('COLLECT', 3, 'blue', 4));
    const afterRepeated = recordPlaytestEvent(afterFirst, event('COLLECT', 5, 'blue', 6));

    expect(Object.keys(afterRepeated.milestones)).toEqual(['blue', 'red', 'amber', 'violet']);
    expect(Object.keys(afterRepeated.totals)).toEqual(['blue', 'red', 'amber', 'violet']);
    expect(afterRepeated.activeTeamIds).toEqual(['blue', 'red']);
    expect(afterRepeated.milestones.blue.firstCollectSeconds).toBe(3);
    expect(afterRepeated.totals.blue.collected).toBe(10);
    expect(initial.milestones.blue.firstCollectSeconds).toBeNull();
    expect(initial.totals.blue.collected).toBe(0);
  });

  it('maps gameplay events to bounded milestones and totals', () => {
    const events = [
      event('DEPOSIT', 4, 'blue', 8),
      event('BUILD_FUNDED', 5, 'blue'),
      event('BUILD_COMPLETE', 9, 'blue'),
      event('GROWTH_APPLIED', 12, 'blue'),
      event('ACTIVE_SKILL', 13, 'blue'),
      event('RETREAT_STARTED', 14, 'blue'),
      event('PLAYER_DEFEATED', 17, 'blue'),
      event('RESOURCE_DROPPED', 17, 'blue', 5),
      event('CORE_DESTROYED', 23, 'blue'),
      event('MATCH_FINISHED', 30),
    ];
    const state = events.reduce(recordPlaytestEvent, createPlaytestTelemetry(['blue', 'red']));

    expect(state.milestones.blue).toEqual({
      firstCollectSeconds: null,
      firstDepositSeconds: 4,
      firstBuildFundedSeconds: 5,
      firstBuildCompleteSeconds: 9,
      firstGrowthSeconds: 12,
      firstSkillSeconds: 13,
      firstRetreatSeconds: 14,
      firstDefeatSeconds: 17,
      firstCoreDestroyedSeconds: 23,
    });
    expect(state.totals.blue).toEqual({
      collected: 0,
      deposited: 8,
      dropped: 5,
      defeats: 1,
      retreats: 1,
      growthChoices: 1,
      buildsCompleted: 1,
    });
    expect(state.matchFinishedSeconds).toBe(30);
    expect(Object.values(state).some(Array.isArray)).toBe(true);
    expect('events' in state).toBe(false);
  });

  it('ignores inactive teams and irrelevant events without adding keys or history', () => {
    const initial = createPlaytestTelemetry(['blue', 'red']);
    const inactive = recordPlaytestEvent(initial, event('COLLECT', 2, 'amber', 99));
    const irrelevant = recordPlaytestEvent(inactive, event('WAVE_SPAWN', 8, 'blue', 20));

    expect(irrelevant).toEqual(initial);
    expect(Object.keys(irrelevant)).toEqual([
      'activeTeamIds',
      'milestones',
      'totals',
      'matchFinishedSeconds',
    ]);
  });

  it('returns a detached fixed-shape snapshot', () => {
    const state = recordPlaytestEvent(
      createPlaytestTelemetry(['blue', 'red', 'amber', 'violet']),
      event('COLLECT', 3, 'violet', 7),
    );
    const snapshot = snapshotPlaytestTelemetry(state);

    expect(snapshot).toEqual(state);
    expect(snapshot).not.toBe(state);
    expect(snapshot.activeTeamIds).not.toBe(state.activeTeamIds);
    expect(snapshot.milestones.violet).not.toBe(state.milestones.violet);
    expect(snapshot.totals.violet).not.toBe(state.totals.violet);
  });
});
