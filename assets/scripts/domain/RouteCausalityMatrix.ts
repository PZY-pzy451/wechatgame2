import type { GrowthRoute } from './GrowthRules';

export type RouteCausalityTeamId = 'blue' | 'red';

export interface RouteCausalityMatchSample {
  readonly seed: number;
  readonly completed: boolean;
  readonly winnerId: RouteCausalityTeamId | null;
  readonly maximumEventCount: number;
  readonly teamRoutes: Readonly<Record<RouteCausalityTeamId, GrowthRoute>>;
}

export interface RouteCausalityBucket {
  readonly appearances: number;
  readonly wins: number;
  readonly winRate: number;
}

export interface RouteCausalityPairing {
  readonly leftRoute: GrowthRoute;
  readonly rightRoute: GrowthRoute;
  readonly matches: number;
  readonly leftWins: number;
  readonly rightWins: number;
}

export interface RouteCausalityReport {
  readonly runCount: number;
  readonly completedRuns: number;
  readonly maximumEventCount: number;
  readonly incompleteSeeds: readonly number[];
  readonly routes: Readonly<Record<GrowthRoute, RouteCausalityBucket>>;
  readonly pairings: readonly RouteCausalityPairing[];
}

const ROUTES: readonly GrowthRoute[] = ['equipment', 'body', 'army', 'economy', 'territory'];

export function aggregateRouteCausality(
  samples: readonly RouteCausalityMatchSample[],
): RouteCausalityReport {
  const mutableRoutes = Object.fromEntries(
    ROUTES.map((route) => [route, { appearances: 0, wins: 0 }]),
  ) as Record<GrowthRoute, { appearances: number; wins: number }>;
  const pairings = new Map<string, {
    leftRoute: GrowthRoute;
    rightRoute: GrowthRoute;
    matches: number;
    leftWins: number;
    rightWins: number;
  }>();
  const completed = samples.filter((sample) => sample.completed && sample.winnerId !== null);
  for (const sample of completed) {
    for (const teamId of ['blue', 'red'] as const) {
      const route = sample.teamRoutes[teamId];
      mutableRoutes[route].appearances += 1;
      mutableRoutes[route].wins += Number(sample.winnerId === teamId);
    }
    const [leftRoute, rightRoute] = [...Object.values(sample.teamRoutes)]
      .sort((left, right) => ROUTES.indexOf(left) - ROUTES.indexOf(right)) as [GrowthRoute, GrowthRoute];
    const key = `${leftRoute}:${rightRoute}`;
    const pairing = pairings.get(key) ?? {
      leftRoute,
      rightRoute,
      matches: 0,
      leftWins: 0,
      rightWins: 0,
    };
    const winningRoute = sample.teamRoutes[sample.winnerId as RouteCausalityTeamId];
    pairing.matches += 1;
    pairing.leftWins += Number(winningRoute === leftRoute);
    pairing.rightWins += Number(winningRoute === rightRoute);
    pairings.set(key, pairing);
  }
  return {
    runCount: samples.length,
    completedRuns: completed.length,
    maximumEventCount: samples.reduce((maximum, sample) => Math.max(maximum, sample.maximumEventCount), 0),
    incompleteSeeds: samples
      .filter((sample) => !sample.completed || sample.winnerId === null)
      .map((sample) => sample.seed),
    routes: Object.fromEntries(ROUTES.map((route) => {
      const bucket = mutableRoutes[route];
      return [route, {
        appearances: bucket.appearances,
        wins: bucket.wins,
        winRate: bucket.appearances === 0 ? 0 : bucket.wins / bucket.appearances,
      } satisfies RouteCausalityBucket];
    })) as Record<GrowthRoute, RouteCausalityBucket>,
    pairings: [...pairings.values()],
  };
}
