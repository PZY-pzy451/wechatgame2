import { describe, expect, it } from 'vitest';

import { aggregateRouteCausality } from '../../assets/scripts/domain/RouteCausalityMatrix';

describe('aggregateRouteCausality', () => {
  it('counts fixed-route wins and directed matchups without treating choice frequency as strength', () => {
    const report = aggregateRouteCausality([
      {
        seed: 1,
        completed: true,
        winnerId: 'blue',
        maximumEventCount: 80,
        teamRoutes: { blue: 'equipment', red: 'territory' },
      },
      {
        seed: 1,
        completed: true,
        winnerId: 'red',
        maximumEventCount: 90,
        teamRoutes: { blue: 'territory', red: 'equipment' },
      },
    ]);

    expect(report).toMatchObject({ runCount: 2, completedRuns: 2, maximumEventCount: 90 });
    expect(report.routes.equipment).toEqual({ appearances: 2, wins: 2, winRate: 1 });
    expect(report.routes.territory).toEqual({ appearances: 2, wins: 0, winRate: 0 });
    expect(report.pairings).toContainEqual({
      leftRoute: 'equipment',
      rightRoute: 'territory',
      matches: 2,
      leftWins: 2,
      rightWins: 0,
    });
  });
});
