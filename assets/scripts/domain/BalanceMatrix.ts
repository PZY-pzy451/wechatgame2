import type { BotPersonality } from '../ai/BotBrain';
import type { GrowthRoute } from './GrowthRules';
import type { PaceProfile } from './PaceProfile';
import type { CatchupTelemetryEntry } from './CatchupTelemetry';

export type BalanceTeamId = 'blue' | 'red' | 'amber' | 'violet';
export type BalanceRouteKey = GrowthRoute | 'unselected';
export type BalanceConfigurationKey = '2p-standard' | '2p-compact' | '4p-standard' | '4p-compact';

export interface BalanceTeamSample {
  readonly teamId: BalanceTeamId;
  readonly spawnSlot: BalanceTeamId;
  readonly personality: BotPersonality;
  readonly mainRoute: GrowthRoute | null;
  readonly survived: boolean;
  readonly skillsUsed: number;
  readonly retreats: number;
  readonly catchup?: CatchupTelemetryEntry;
}

export interface BalanceRunSample {
  readonly seed: number;
  readonly playerCount?: 2 | 4;
  readonly paceProfile: PaceProfile;
  readonly completed: boolean;
  readonly durationSeconds: number;
  readonly winnerId: BalanceTeamId | null;
  readonly maximumEventCount: number;
  readonly highestThreatLevel: number;
  readonly teams: readonly BalanceTeamSample[];
}

export interface BalanceRateBucket {
  readonly appearances: number;
  readonly wins: number;
  readonly winRate: number;
}

export interface BalanceMatrixReport {
  readonly runCount: number;
  readonly completedRuns: number;
  readonly incompleteSeeds: readonly number[];
  readonly durationSeconds: { readonly p50: number | null; readonly p90: number | null };
  readonly maximumEventCount: number;
  readonly completedAtThreatSeven: number;
  readonly totalSkillsUsed: number;
  readonly totalRetreats: number;
  readonly catchupTotals: {
    readonly activations: number;
    readonly activeSeconds: number;
    readonly bonusMaterialCollected: number;
    readonly teamsEverActivated: number;
  };
  readonly configurations: Readonly<Record<BalanceConfigurationKey, BalanceConfigurationSummary>>;
  readonly teams: Readonly<Record<BalanceTeamId, BalanceRateBucket>>;
  readonly spawnSlots: Readonly<Record<BalanceTeamId, BalanceRateBucket>>;
  readonly personalities: Readonly<Record<BotPersonality, BalanceRateBucket>>;
  readonly routes: Readonly<Record<BalanceRouteKey, BalanceRateBucket>>;
  readonly fairnessSpreads: {
    readonly teamWinRate: number;
    readonly spawnSlotWinRate: number;
    readonly personalityWinRate: number;
    readonly routeWinRate: number;
  };
}

export interface BalanceConfigurationSummary {
  readonly runCount: number;
  readonly completedRuns: number;
  readonly completionRate: number;
  readonly durationSeconds: {
    readonly average: number | null;
    readonly p50: number | null;
    readonly p90: number | null;
  };
}

const TEAM_IDS: readonly BalanceTeamId[] = ['blue', 'red', 'amber', 'violet'];
const PERSONALITIES: readonly BotPersonality[] = ['economy', 'raider'];
const ROUTES: readonly BalanceRouteKey[] = [
  'equipment',
  'body',
  'army',
  'economy',
  'territory',
  'unselected',
];
const CONFIGURATION_KEYS: readonly BalanceConfigurationKey[] = [
  '2p-standard',
  '2p-compact',
  '4p-standard',
  '4p-compact',
];

function emptyBucket(): BalanceRateBucket {
  return { appearances: 0, wins: 0, winRate: 0 };
}

function createBuckets<Key extends string>(keys: readonly Key[]): Record<Key, BalanceRateBucket> {
  return Object.fromEntries(keys.map((key) => [key, emptyBucket()])) as Record<Key, BalanceRateBucket>;
}

function addAppearance(bucket: BalanceRateBucket, won: boolean): BalanceRateBucket {
  const appearances = bucket.appearances + 1;
  const wins = bucket.wins + Number(won);
  return { appearances, wins, winRate: wins / appearances };
}

function percentile(values: readonly number[], proportion: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.max(0, Math.ceil(sorted.length * proportion) - 1)];
}

function average(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function rateSpread<Key extends string>(buckets: Readonly<Record<Key, BalanceRateBucket>>): number {
  const observed = Object.values<BalanceRateBucket>(buckets).filter((bucket) => bucket.appearances > 0);
  if (observed.length < 2) return 0;
  const rates = observed.map((bucket) => bucket.winRate);
  return Number((Math.max(...rates) - Math.min(...rates)).toFixed(6));
}

function configurationKey(run: BalanceRunSample): BalanceConfigurationKey {
  const playerCount = run.playerCount ?? (run.teams.length >= 4 ? 4 : 2);
  return `${playerCount}p-${run.paceProfile}`;
}

export function aggregateBalanceRuns(runs: readonly BalanceRunSample[]): BalanceMatrixReport {
  const completed = runs.filter((run) => run.completed && run.winnerId !== null);
  const teams = createBuckets(TEAM_IDS);
  const spawnSlots = createBuckets(TEAM_IDS);
  const personalities = createBuckets(PERSONALITIES);
  const routes = createBuckets(ROUTES);
  let totalSkillsUsed = 0;
  let totalRetreats = 0;
  let catchupActivations = 0;
  let catchupActiveSeconds = 0;
  let catchupBonusMaterialCollected = 0;
  let teamsEverActivated = 0;
  const configurations = Object.fromEntries(CONFIGURATION_KEYS.map((key) => {
    const matching = runs.filter((run) => configurationKey(run) === key);
    const completedMatching = matching.filter((run) => run.completed && run.winnerId !== null);
    const durations = completedMatching.map((run) => run.durationSeconds);
    return [key, {
      runCount: matching.length,
      completedRuns: completedMatching.length,
      completionRate: matching.length === 0 ? 0 : completedMatching.length / matching.length,
      durationSeconds: {
        average: average(durations),
        p50: percentile(durations, 0.5),
        p90: percentile(durations, 0.9),
      },
    } satisfies BalanceConfigurationSummary];
  })) as Record<BalanceConfigurationKey, BalanceConfigurationSummary>;

  for (const run of completed) {
    for (const team of run.teams) {
      const won = team.teamId === run.winnerId;
      teams[team.teamId] = addAppearance(teams[team.teamId], won);
      spawnSlots[team.spawnSlot] = addAppearance(spawnSlots[team.spawnSlot], won);
      personalities[team.personality] = addAppearance(personalities[team.personality], won);
      const route = team.mainRoute ?? 'unselected';
      routes[route] = addAppearance(routes[route], won);
      totalSkillsUsed += team.skillsUsed;
      totalRetreats += team.retreats;
      catchupActivations += team.catchup?.activations ?? 0;
      catchupActiveSeconds += team.catchup?.activeSeconds ?? 0;
      catchupBonusMaterialCollected += team.catchup?.bonusMaterialCollected ?? 0;
      teamsEverActivated += Number(team.catchup?.everActivated ?? false);
    }
  }

  return {
    runCount: runs.length,
    completedRuns: completed.length,
    incompleteSeeds: runs.filter((run) => !run.completed || run.winnerId === null).map((run) => run.seed),
    durationSeconds: {
      p50: percentile(completed.map((run) => run.durationSeconds), 0.5),
      p90: percentile(completed.map((run) => run.durationSeconds), 0.9),
    },
    maximumEventCount: runs.reduce((maximum, run) => Math.max(maximum, run.maximumEventCount), 0),
    completedAtThreatSeven: completed.filter((run) => run.highestThreatLevel >= 7).length,
    totalSkillsUsed,
    totalRetreats,
    catchupTotals: {
      activations: catchupActivations,
      activeSeconds: Number(catchupActiveSeconds.toFixed(3)),
      bonusMaterialCollected: Number(catchupBonusMaterialCollected.toFixed(3)),
      teamsEverActivated,
    },
    configurations,
    teams,
    spawnSlots,
    personalities,
    routes,
    fairnessSpreads: {
      teamWinRate: rateSpread(teams),
      spawnSlotWinRate: rateSpread(spawnSlots),
      personalityWinRate: rateSpread(personalities),
      routeWinRate: rateSpread(routes),
    },
  };
}
