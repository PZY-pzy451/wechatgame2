import { describe, expect, it } from 'vitest';
import {
  createPlaytestTelemetry,
  recordPlaytestCatchupActivity,
  recordPlaytestCatchupBonusMaterial,
  recordPlaytestEvent,
  recordPlaytestGrowthDecision,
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
      event('BUILD_COMPLETE', 10, 'blue', 2),
      event('FORM_STAGE_UP', 11, 'blue', 1),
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
      firstFormStageUpSeconds: 11,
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
      largestSingleDrop: 5,
      defeats: 1,
      skillsUsed: 1,
      retreats: 1,
      growthChoices: 1,
      buildsCompleted: 2,
      buildingUpgrades: 1,
      formStageUps: 1,
      buildCommitments: 0,
      recoveryObjectivesAssigned: 0,
      recoveryObjectivesReached: 0,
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
      'growthDecisions',
      'matchFinishedSeconds',
      'catchup',
    ]);
  });

  it('records fixed-shape growth timing, card slot and timeout aggregates', () => {
    let state = createPlaytestTelemetry(['blue', 'red']);
    state = recordPlaytestGrowthDecision(state, 'blue', {
      source: 'player',
      decisionSeconds: 3.25,
      cardSlot: 2,
    });
    state = recordPlaytestGrowthDecision(state, 'blue', {
      source: 'timeout',
      decisionSeconds: 8,
      cardSlot: 1,
    });

    expect(state.growthDecisions.blue).toEqual({
      choices: 2,
      playerChoices: 1,
      botChoices: 0,
      timeouts: 1,
      totalDecisionSeconds: 11.25,
      cardSlotCounts: [0, 1, 1],
    });
    expect(state.growthDecisions.red.cardSlotCounts).toEqual([0, 0, 0]);
  });

  it('tracks bounded commitment, recovery and largest-drop evidence', () => {
    const state = [
      event('BUILD_PRIORITY_CHANGED', 3, 'blue'),
      event('RECOVERY_OBJECTIVE_ASSIGNED', 8, 'blue'),
      event('RECOVERY_OBJECTIVE_REACHED', 12, 'blue'),
      event('RESOURCE_DROPPED', 16, 'blue', 7),
      event('RESOURCE_DROPPED', 22, 'blue', 4),
    ].reduce(recordPlaytestEvent, createPlaytestTelemetry(['blue', 'red']));

    expect(state.totals.blue).toMatchObject({
      buildCommitments: 1,
      recoveryObjectivesAssigned: 1,
      recoveryObjectivesReached: 1,
      dropped: 11,
      largestSingleDrop: 7,
    });
  });

  it('embeds fixed catch-up aggregates without adding an event history', () => {
    let state = createPlaytestTelemetry(['blue', 'red']);
    state = recordPlaytestCatchupActivity(state, 'blue', false, true, 1.5);
    state = recordPlaytestCatchupBonusMaterial(state, 'blue', 2.25);
    const snapshot = snapshotPlaytestTelemetry(state);

    expect(snapshot.catchup.blue).toEqual({
      activations: 1,
      activeSeconds: 1.5,
      bonusMaterialCollected: 2.25,
      everActivated: true,
    });
    expect('events' in snapshot.catchup).toBe(false);
  });

  it('returns a detached fixed-shape snapshot', () => {
    const state = recordPlaytestEvent(
      createPlaytestTelemetry(['blue', 'red', 'amber', 'violet']),
      event('COLLECT', 3, 'violet', 7),
    );
    const snapshot = snapshotPlaytestTelemetry(state);

    expect(snapshot).not.toBe(state);
    expect(snapshot.activeTeamIds).not.toBe(state.activeTeamIds);
    expect(snapshot.milestones.violet).not.toBe(state.milestones.violet);
    expect(snapshot.totals.violet).not.toBe(state.totals.violet);
    expect(snapshot.growthDecisions.violet).not.toBe(state.growthDecisions.violet);
    expect(snapshot.growthDecisions.violet.cardSlotCounts)
      .not.toBe(state.growthDecisions.violet.cardSlotCounts);
    expect(snapshot.catchup).toEqual(state.catchup);
    expect(snapshot.catchup).not.toBe(state.catchup);
  });
});
