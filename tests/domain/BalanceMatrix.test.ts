import { describe, expect, it } from 'vitest';

import {
  aggregateBalanceRuns,
  type BalanceRunSample,
} from '../../assets/scripts/domain/BalanceMatrix';

const samples: readonly BalanceRunSample[] = [
  {
    seed: 1,
    paceProfile: 'standard',
    completed: true,
    durationSeconds: 10,
    winnerId: 'blue',
    maximumEventCount: 80,
    highestThreatLevel: 7,
    teams: [
      { teamId: 'blue', spawnSlot: 'blue', personality: 'economy', mainRoute: 'economy', survived: true, skillsUsed: 2, retreats: 1, catchup: { activations: 2, activeSeconds: 12.5, bonusMaterialCollected: 3.5, everActivated: true } },
      { teamId: 'red', spawnSlot: 'red', personality: 'raider', mainRoute: 'equipment', survived: false, skillsUsed: 3, retreats: 0 },
    ],
  },
  {
    seed: 2,
    paceProfile: 'standard',
    completed: true,
    durationSeconds: 20,
    winnerId: 'red',
    maximumEventCount: 100,
    highestThreatLevel: 7,
    teams: [
      { teamId: 'blue', spawnSlot: 'red', personality: 'economy', mainRoute: 'territory', survived: false, skillsUsed: 1, retreats: 0 },
      { teamId: 'red', spawnSlot: 'blue', personality: 'raider', mainRoute: 'equipment', survived: true, skillsUsed: 4, retreats: 1, catchup: { activations: 1, activeSeconds: 4, bonusMaterialCollected: 1.25, everActivated: true } },
    ],
  },
  {
    seed: 3,
    paceProfile: 'standard',
    completed: true,
    durationSeconds: 30,
    winnerId: 'blue',
    maximumEventCount: 95,
    highestThreatLevel: 7,
    teams: [
      { teamId: 'blue', spawnSlot: 'red', personality: 'economy', mainRoute: 'economy', survived: true, skillsUsed: 2, retreats: 0 },
      { teamId: 'red', spawnSlot: 'blue', personality: 'raider', mainRoute: 'army', survived: false, skillsUsed: 2, retreats: 0 },
    ],
  },
  {
    seed: 4,
    paceProfile: 'standard',
    completed: true,
    durationSeconds: 40,
    winnerId: 'red',
    maximumEventCount: 90,
    highestThreatLevel: 7,
    teams: [
      { teamId: 'blue', spawnSlot: 'blue', personality: 'economy', mainRoute: null, survived: false, skillsUsed: 0, retreats: 0 },
      { teamId: 'red', spawnSlot: 'red', personality: 'raider', mainRoute: 'army', survived: true, skillsUsed: 2, retreats: 0 },
    ],
  },
  {
    seed: 5,
    paceProfile: 'standard',
    completed: true,
    durationSeconds: 50,
    winnerId: 'blue',
    maximumEventCount: 84,
    highestThreatLevel: 7,
    teams: [
      { teamId: 'blue', spawnSlot: 'blue', personality: 'economy', mainRoute: 'territory', survived: true, skillsUsed: 2, retreats: 1 },
      { teamId: 'red', spawnSlot: 'red', personality: 'raider', mainRoute: 'equipment', survived: false, skillsUsed: 3, retreats: 0 },
    ],
  },
  {
    seed: 99,
    paceProfile: 'standard',
    completed: false,
    durationSeconds: 900,
    winnerId: null,
    maximumEventCount: 100,
    highestThreatLevel: 5,
    teams: [],
  },
];

describe('BalanceMatrix', () => {
  it('separates incomplete seeds and reports hand-derived P50/P90 duration', () => {
    const report = aggregateBalanceRuns(samples);

    expect(report.runCount).toBe(6);
    expect(report.completedRuns).toBe(5);
    expect(report.incompleteSeeds).toEqual([99]);
    expect(report.durationSeconds).toEqual({ p50: 30, p90: 50 });
    expect(report.maximumEventCount).toBe(100);
    expect(report.completedAtThreatSeven).toBe(5);
    expect(report.configurations['2p-standard']).toEqual({
      runCount: 6,
      completedRuns: 5,
      completionRate: 5 / 6,
      durationSeconds: { average: 30, p50: 30, p90: 50 },
    });
    expect(report.configurations['4p-compact'].completionRate).toBe(0);
  });

  it('uses zero-safe fixed buckets for team, personality, and route win rates', () => {
    const report = aggregateBalanceRuns(samples);

    expect(report.teams.blue).toEqual({ appearances: 5, wins: 3, winRate: 0.6 });
    expect(report.personalities.economy).toEqual({ appearances: 5, wins: 3, winRate: 0.6 });
    expect(report.personalities.raider).toEqual({ appearances: 5, wins: 2, winRate: 0.4 });
    expect(report.routes.equipment).toEqual({ appearances: 3, wins: 1, winRate: 1 / 3 });
    expect(report.routes.body).toEqual({ appearances: 0, wins: 0, winRate: 0 });
    expect(Object.values(report.routes).every((bucket) => Number.isFinite(bucket.winRate))).toBe(true);
  });

  it('separates physical spawn-slot fairness from team identity', () => {
    const report = aggregateBalanceRuns(samples);

    expect(report.spawnSlots.blue).toEqual({ appearances: 5, wins: 3, winRate: 0.6 });
    expect(report.spawnSlots.red).toEqual({ appearances: 5, wins: 2, winRate: 0.4 });
    expect(report.spawnSlots.amber).toEqual({ appearances: 0, wins: 0, winRate: 0 });
    expect(report.fairnessSpreads).toMatchObject({
      teamWinRate: 0.2,
      spawnSlotWinRate: 0.2,
      personalityWinRate: 0.2,
    });
  });

  it('aggregates bounded catch-up evidence without histories', () => {
    const report = aggregateBalanceRuns(samples);

    expect(report.catchupTotals).toEqual({
      activations: 3,
      activeSeconds: 16.5,
      bonusMaterialCollected: 4.75,
      teamsEverActivated: 2,
    });
  });
});
