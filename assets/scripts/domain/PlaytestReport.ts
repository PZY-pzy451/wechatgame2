import type { BotPersonality } from '../ai/BotBrain';
import type { GrowthLevels, GrowthRoute } from './GrowthRules';
import type { PaceProfile } from './PaceProfile';
import type {
  PlaytestMilestones,
  GrowthDecisionTotals,
  PlaytestTeamId,
  PlaytestTotals,
} from './PlaytestTelemetry';
import type { CatchupTelemetryEntry } from './CatchupTelemetry';
import type { LocalMatchSnapshot, TeamId } from '../simulation/LocalMatchSimulation';

export interface PlaytestTeamReport {
  readonly active: boolean;
  readonly personality: BotPersonality;
  readonly eliminated: boolean;
  readonly mainRoute: GrowthRoute | null;
  readonly routeLevels: GrowthLevels;
  readonly coreHp: number;
  readonly maxCoreHp: number;
  readonly completedBuildingSites: number;
  readonly totalBuildingLevels: number;
  readonly milestones: PlaytestMilestones;
  readonly telemetry: PlaytestTotals;
  readonly growthDecision: GrowthDecisionTotals;
  readonly catchup: CatchupTelemetryEntry;
}

export interface PlaytestReport {
  readonly schemaVersion: 2;
  readonly source: 'local-qa-snapshot';
  readonly simulationEvidenceOnly: true;
  readonly match: {
    readonly paceProfile: PaceProfile;
    readonly playerCount: number;
    readonly elapsedSeconds: number;
    readonly finishedSeconds: number | null;
    readonly phase: LocalMatchSnapshot['match']['phase'];
    readonly waveNumber: number;
    readonly threatLevel: number;
    readonly nextThreatLevel: number | null;
    readonly winnerId: TeamId | null;
    readonly survivingCoreIds: readonly TeamId[];
  };
  readonly teams: Readonly<Record<PlaytestTeamId, PlaytestTeamReport>>;
}

const TEAM_IDS: readonly PlaytestTeamId[] = ['blue', 'red', 'amber', 'violet'];

function rounded(value: number): number {
  return Number(value.toFixed(3));
}

export function createPlaytestReport(snapshot: LocalMatchSnapshot): PlaytestReport {
  const teams = Object.fromEntries(TEAM_IDS.map((teamId) => {
    const player = snapshot.players[teamId];
    const buildings = snapshot.buildings.filter((building) => building.teamId === teamId);
    return [teamId, {
      active: snapshot.teamIds.includes(teamId),
      personality: player.botPersonality,
      eliminated: player.eliminated,
      mainRoute: player.growth.mainRoute,
      routeLevels: { ...player.growth.levels },
      coreHp: rounded(player.coreHp),
      maxCoreHp: player.maxCoreHp,
      completedBuildingSites: buildings.filter((building) => building.level > 0).length,
      totalBuildingLevels: buildings.reduce((total, building) => total + building.level, 0),
      milestones: { ...snapshot.playtestTelemetry.milestones[teamId] },
      telemetry: { ...snapshot.playtestTelemetry.totals[teamId] },
      growthDecision: {
        ...snapshot.playtestTelemetry.growthDecisions[teamId],
        cardSlotCounts: [
          snapshot.playtestTelemetry.growthDecisions[teamId].cardSlotCounts[0],
          snapshot.playtestTelemetry.growthDecisions[teamId].cardSlotCounts[1],
          snapshot.playtestTelemetry.growthDecisions[teamId].cardSlotCounts[2],
        ],
      },
      catchup: {
        ...snapshot.playtestTelemetry.catchup[teamId],
        activeSeconds: rounded(snapshot.playtestTelemetry.catchup[teamId].activeSeconds),
        bonusMaterialCollected: rounded(
          snapshot.playtestTelemetry.catchup[teamId].bonusMaterialCollected,
        ),
      },
    } satisfies PlaytestTeamReport];
  })) as unknown as Record<PlaytestTeamId, PlaytestTeamReport>;

  return {
    schemaVersion: 2,
    source: 'local-qa-snapshot',
    simulationEvidenceOnly: true,
    match: {
      paceProfile: snapshot.paceProfile,
      playerCount: snapshot.teamIds.length,
      elapsedSeconds: rounded(snapshot.elapsedSeconds),
      finishedSeconds: snapshot.playtestTelemetry.matchFinishedSeconds === null
        ? null
        : rounded(snapshot.playtestTelemetry.matchFinishedSeconds),
      phase: snapshot.match.phase,
      waveNumber: snapshot.match.waveNumber,
      threatLevel: snapshot.match.threatLevel,
      nextThreatLevel: snapshot.nextThreatLevel,
      winnerId: snapshot.winnerId,
      survivingCoreIds: [...snapshot.survivingCoreIds],
    },
    teams,
  };
}
