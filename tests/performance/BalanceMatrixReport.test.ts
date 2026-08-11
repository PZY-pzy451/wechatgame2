import { describe, expect, it } from 'vitest';

import {
  createBalanceDiagnosticAssignment,
  createBalanceDiagnosticSeed,
  createRouteMirrorAssignments,
  runBalanceMatrix,
} from '../../tools/run-balance-matrix';

describe('balance matrix report runner', () => {
  it('crosses fixed route, identity, spawn and personality in mirrored pairs', () => {
    const assignments = createRouteMirrorAssignments('equipment', 'territory');
    expect(assignments).toHaveLength(8);
    for (const route of ['equipment', 'territory'] as const) {
      const observations = assignments.flatMap((assignment) =>
        (['blue', 'red'] as const)
          .filter((teamId) => assignment.forcedGrowthRoutes[teamId] === route)
          .map((teamId) => ({
            teamId,
            spawnSlot: teamId === 'blue'
              ? assignment.spawnRotation === 0 ? 'blue' : 'red'
              : assignment.spawnRotation === 0 ? 'red' : 'blue',
            personality: assignment.botPersonalities[teamId],
          })),
      );
      expect(new Set(observations.map(({ teamId }) => teamId))).toEqual(new Set(['blue', 'red']));
      expect(new Set(observations.map(({ spawnSlot }) => spawnSlot))).toEqual(new Set(['blue', 'red']));
      expect(new Set(observations.map(({ personality }) => personality)))
        .toEqual(new Set(['economy', 'raider']));
    }
  });

  it('crosses spawn rotation and personality rotation instead of confounding them', () => {
    for (const playerCount of [2, 4] as const) {
      const teams = playerCount === 2
        ? ['blue', 'red'] as const
        : ['blue', 'red', 'amber', 'violet'] as const;
      const observed = new Map<string, Set<string>>();
      const pairedSeeds = new Set<number>();
      for (let sampleIndex = 0; sampleIndex < playerCount * 2; sampleIndex += 1) {
        const assignment = createBalanceDiagnosticAssignment(playerCount, sampleIndex);
        pairedSeeds.add(createBalanceDiagnosticSeed(0, playerCount, sampleIndex));
        teams.forEach((teamId, identityIndex) => {
          const slot = teams[(identityIndex + assignment.spawnRotation) % teams.length];
          const key = slot;
          observed.set(key, new Set([
            ...(observed.get(key) ?? []),
            assignment.botPersonalities[teamId],
          ]));
        });
      }
      expect([...observed.values()].every((personalities) => personalities.size === 2)).toBe(true);
      expect(pairedSeeds.size).toBe(1);
    }
  });

  it('uses real two/four-side standard/compact simulations without boundary leaks', () => {
    const report = runBalanceMatrix({ seedsPerConfiguration: 2, maximumSeconds: 900 });

    expect(report.runCount).toBe(8);
    expect(report.completedRuns).toBe(8);
    expect(report.incompleteSeeds).toEqual([]);
    expect(report.maximumEventCount).toBeLessThanOrEqual(100);
    expect(report.completedAtThreatSeven).toBe(8);
    expect(report.totalSkillsUsed).toBeGreaterThan(0);
    expect(Object.values(report.personalities).every((bucket) => Number.isFinite(bucket.winRate)))
      .toBe(true);
  });
});
