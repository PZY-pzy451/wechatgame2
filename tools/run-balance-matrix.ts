import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  aggregateBalanceRuns,
  type BalanceMatrixReport,
  type BalanceRunSample,
  type BalanceTeamId,
} from '../assets/scripts/domain/BalanceMatrix';
import {
  aggregateRouteCausality,
  type RouteCausalityMatchSample,
  type RouteCausalityReport,
} from '../assets/scripts/domain/RouteCausalityMatrix';
import { MatchPhase } from '../assets/scripts/battle/MatchPhase';
import type { BotPersonality } from '../assets/scripts/ai/BotBrain';
import type { PaceProfile } from '../assets/scripts/domain/PaceProfile';
import type { GrowthRoute } from '../assets/scripts/domain/GrowthRules';
import { LocalMatchSimulation } from '../assets/scripts/simulation/LocalMatchSimulation';

export interface BalanceMatrixRunnerOptions {
  readonly seedsPerConfiguration: number;
  readonly maximumSeconds: number;
}

export interface RouteCausalityRunnerOptions {
  readonly seedsPerPair: number;
  readonly maximumSeconds: number;
}

export interface BalanceDiagnosticAssignment {
  readonly spawnRotation: 0 | 1 | 2 | 3;
  readonly botPersonalities: Readonly<Record<BalanceTeamId, BotPersonality>>;
}

export interface RouteMirrorAssignment extends BalanceDiagnosticAssignment {
  readonly spawnRotation: 0 | 1;
  readonly forcedGrowthRoutes: Readonly<Partial<Record<BalanceTeamId, GrowthRoute>>>;
}

const DEFAULT_TEAM_PERSONALITIES: Readonly<Record<BalanceTeamId, BotPersonality>> = {
  blue: 'economy',
  red: 'raider',
  amber: 'economy',
  violet: 'raider',
};

const CONFIGURATIONS: readonly {
  readonly playerCount: 2 | 4;
  readonly paceProfile: PaceProfile;
}[] = [
  { playerCount: 2, paceProfile: 'standard' },
  { playerCount: 2, paceProfile: 'compact' },
  { playerCount: 4, paceProfile: 'standard' },
  { playerCount: 4, paceProfile: 'compact' },
];

const GROWTH_ROUTES: readonly GrowthRoute[] = [
  'equipment',
  'body',
  'army',
  'economy',
  'territory',
];

export function runBalanceMatrix(options: BalanceMatrixRunnerOptions): BalanceMatrixReport {
  if (!Number.isInteger(options.seedsPerConfiguration) || options.seedsPerConfiguration <= 0) {
    throw new RangeError('seedsPerConfiguration must be a positive integer');
  }
  if (!Number.isFinite(options.maximumSeconds) || options.maximumSeconds <= 0) {
    throw new RangeError('maximumSeconds must be finite and positive');
  }

  const samples: BalanceRunSample[] = [];
  for (const [configurationIndex, configuration] of CONFIGURATIONS.entries()) {
    for (let seedIndex = 1; seedIndex <= options.seedsPerConfiguration; seedIndex += 1) {
      const sampleIndex = seedIndex - 1;
      const seed = createBalanceDiagnosticSeed(
        configurationIndex,
        configuration.playerCount,
        sampleIndex,
      );
      const assignment = createBalanceDiagnosticAssignment(
        configuration.playerCount,
        sampleIndex,
      );
      samples.push(runOne(
        seed,
        configuration.playerCount,
        configuration.paceProfile,
        options.maximumSeconds,
        assignment.spawnRotation,
        assignment.botPersonalities,
      ));
    }
  }
  return aggregateBalanceRuns(samples);
}

export function runRouteCausalityMatrix(
  options: RouteCausalityRunnerOptions,
): RouteCausalityReport {
  if (!Number.isInteger(options.seedsPerPair) || options.seedsPerPair <= 0) {
    throw new RangeError('seedsPerPair must be a positive integer');
  }
  if (!Number.isFinite(options.maximumSeconds) || options.maximumSeconds <= 0) {
    throw new RangeError('maximumSeconds must be finite and positive');
  }
  const samples: RouteCausalityMatchSample[] = [];
  let pairIndex = 0;
  for (let leftIndex = 0; leftIndex < GROWTH_ROUTES.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < GROWTH_ROUTES.length; rightIndex += 1) {
      const leftRoute = GROWTH_ROUTES[leftIndex];
      const rightRoute = GROWTH_ROUTES[rightIndex];
      const assignments = createRouteMirrorAssignments(leftRoute, rightRoute);
      for (let seedIndex = 0; seedIndex < options.seedsPerPair; seedIndex += 1) {
        const seed = 50_000 + pairIndex * 100 + seedIndex;
        for (const paceProfile of ['standard', 'compact'] as const) {
          for (const assignment of assignments) {
            const run = runOne(
              seed,
              2,
              paceProfile,
              options.maximumSeconds,
              assignment.spawnRotation,
              assignment.botPersonalities,
              assignment.forcedGrowthRoutes,
            );
            samples.push({
              seed,
              completed: run.completed,
              winnerId: run.winnerId === 'blue' || run.winnerId === 'red' ? run.winnerId : null,
              maximumEventCount: run.maximumEventCount,
              teamRoutes: {
                blue: assignment.forcedGrowthRoutes.blue as GrowthRoute,
                red: assignment.forcedGrowthRoutes.red as GrowthRoute,
              },
            });
          }
        }
      }
      pairIndex += 1;
    }
  }
  return aggregateRouteCausality(samples);
}

export function createBalanceDiagnosticAssignment(
  playerCount: 2 | 4,
  sampleIndex: number,
): BalanceDiagnosticAssignment {
  if (!Number.isInteger(sampleIndex) || sampleIndex < 0) {
    throw new RangeError('sampleIndex must be a non-negative integer');
  }
  const teams = activeTeamIds(playerCount);
  const spawnRotation = (sampleIndex % playerCount) as 0 | 1 | 2 | 3;
  const personalityRotation = Math.floor(sampleIndex / playerCount) % 2;
  return {
    spawnRotation,
    botPersonalities: diagnosticPersonalities(teams, personalityRotation),
  };
}

export function createRouteMirrorAssignments(
  leftRoute: GrowthRoute,
  rightRoute: GrowthRoute,
): readonly RouteMirrorAssignment[] {
  if (leftRoute === rightRoute) throw new RangeError('mirrored routes must be different');
  const assignments: RouteMirrorAssignment[] = [];
  for (const routeSwap of [0, 1] as const) {
    for (const spawnRotation of [0, 1] as const) {
      for (const personalityRotation of [0, 1] as const) {
        assignments.push({
          spawnRotation,
          botPersonalities: diagnosticPersonalities(['blue', 'red'], personalityRotation),
          forcedGrowthRoutes: routeSwap === 0
            ? { blue: leftRoute, red: rightRoute }
            : { blue: rightRoute, red: leftRoute },
        });
      }
    }
  }
  return assignments;
}

export function createBalanceDiagnosticSeed(
  configurationIndex: number,
  playerCount: 2 | 4,
  sampleIndex: number,
): number {
  if (!Number.isInteger(configurationIndex) || configurationIndex < 0) {
    throw new RangeError('configurationIndex must be a non-negative integer');
  }
  if (!Number.isInteger(sampleIndex) || sampleIndex < 0) {
    throw new RangeError('sampleIndex must be a non-negative integer');
  }
  const fullAssignmentCycle = playerCount * 2;
  return configurationIndex * 10_000 + Math.floor(sampleIndex / fullAssignmentCycle) + 1;
}

function runOne(
  seed: number,
  playerCount: 2 | 4,
  paceProfile: PaceProfile,
  maximumSeconds: number,
  spawnRotation: 0 | 1 | 2 | 3,
  botPersonalities: Readonly<Record<BalanceTeamId, BotPersonality>>,
  forcedGrowthRoutes?: Readonly<Partial<Record<BalanceTeamId, GrowthRoute>>>,
): BalanceRunSample {
  const teamIds = activeTeamIds(playerCount);
  const simulation = new LocalMatchSimulation({
    seed,
    playerCount,
    paceProfile,
    botTeams: teamIds,
    spawnRotation,
    botPersonalities,
    forcedGrowthRoutes,
  });
  let maximumEventCount = 0;
  let highestThreatLevel = 1;
  const steps = Math.ceil(maximumSeconds * 10);
  for (let index = 0; index < steps; index += 1) {
    simulation.update(0.1);
    const snapshot = simulation.getSnapshot();
    maximumEventCount = Math.max(maximumEventCount, snapshot.events.length);
    highestThreatLevel = Math.max(highestThreatLevel, snapshot.match.threatLevel);
    if (snapshot.match.phase === MatchPhase.Finished) break;
  }

  const snapshot = simulation.getSnapshot();
  return {
    seed,
    playerCount,
    paceProfile,
    completed: snapshot.match.phase === MatchPhase.Finished && snapshot.winnerId !== null,
    durationSeconds: Number(snapshot.elapsedSeconds.toFixed(3)),
    winnerId: snapshot.winnerId,
    maximumEventCount,
    highestThreatLevel,
    teams: teamIds.map((teamId) => ({
      teamId,
      spawnSlot: snapshot.players[teamId].spawnSlot,
      personality: snapshot.players[teamId].botPersonality,
      mainRoute: snapshot.players[teamId].growth.mainRoute,
      survived: !snapshot.players[teamId].eliminated,
      skillsUsed: snapshot.playtestTelemetry.totals[teamId].skillsUsed,
      retreats: snapshot.playtestTelemetry.totals[teamId].retreats,
      catchup: { ...snapshot.playtestTelemetry.catchup[teamId] },
    })),
  };
}

function activeTeamIds(playerCount: 2 | 4): readonly BalanceTeamId[] {
  return playerCount === 4 ? ['blue', 'red', 'amber', 'violet'] : ['blue', 'red'];
}

function diagnosticPersonalities(
  activeTeams: readonly BalanceTeamId[],
  rotation: number,
): Readonly<Record<BalanceTeamId, BotPersonality>> {
  const personalities = { ...DEFAULT_TEAM_PERSONALITIES };
  for (const [index, teamId] of activeTeams.entries()) {
    personalities[teamId] = (index + rotation) % 2 === 0 ? 'economy' : 'raider';
  }
  return personalities;
}

function markdownReport(report: BalanceMatrixReport): string {
  const rate = (value: number): string => `${(value * 100).toFixed(1)}%`;
  const lines = [
    '# 本地 Bot 平衡矩阵',
    '',
    '> 该报告来自确定性 Bot 模拟，只用于平衡/边界回归，不代表真人留存、理解度或好玩度。',
    '',
    `- 对局：${report.completedRuns}/${report.runCount} 完成`,
    `- 局长：P50 ${report.durationSeconds.p50 ?? 'n/a'} 秒；P90 ${report.durationSeconds.p90 ?? 'n/a'} 秒`,
    `- 事件上限：${report.maximumEventCount}/100`,
    `- 威胁 7 完成局：${report.completedAtThreatSeven}/${report.completedRuns}`,
    `- 技能/撤退：${report.totalSkillsUsed}/${report.totalRetreats}`,
    `- 追赶触发：${report.catchupTotals.activations} 次；累计 ${report.catchupTotals.activeSeconds.toFixed(1)} 秒`,
    `- 追赶额外材料：${report.catchupTotals.bonusMaterialCollected.toFixed(1)}；曾触发队伍样本 ${report.catchupTotals.teamsEverActivated}`,
    '',
    '## 配置局长',
    '',
    '| 配置 | 完成 | 完成率 | 平均 | P50 | P90 |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...Object.entries(report.configurations).map(([key, summary]) =>
      `| ${key} | ${summary.completedRuns}/${summary.runCount} | ${rate(summary.completionRate)} | ${summary.durationSeconds.average?.toFixed(1) ?? 'n/a'} | ${summary.durationSeconds.p50 ?? 'n/a'} | ${summary.durationSeconds.p90 ?? 'n/a'} |`),
    '',
    '## 队伍胜率',
    '',
    '| 队伍 | 出场 | 胜场 | 胜率 |',
    '| --- | ---: | ---: | ---: |',
    ...Object.entries(report.teams).map(([key, bucket]) =>
      `| ${key} | ${bucket.appearances} | ${bucket.wins} | ${rate(bucket.winRate)} |`),
    '',
    '## 出生位胜率',
    '',
    '| 出生位 | 出场 | 胜场 | 胜率 |',
    '| --- | ---: | ---: | ---: |',
    ...Object.entries(report.spawnSlots).map(([key, bucket]) =>
      `| ${key} | ${bucket.appearances} | ${bucket.wins} | ${rate(bucket.winRate)} |`),
    '',
    '## 公平性极差',
    '',
    `- 队伍身份：${rate(report.fairnessSpreads.teamWinRate)}`,
    `- 出生位置：${rate(report.fairnessSpreads.spawnSlotWinRate)}`,
    `- Bot 人格：${rate(report.fairnessSpreads.personalityWinRate)}`,
    `- 主路线：${rate(report.fairnessSpreads.routeWinRate)}`,
    '',
    '## 人格胜率',
    '',
    '| 人格 | 出场 | 胜场 | 胜率 |',
    '| --- | ---: | ---: | ---: |',
    ...Object.entries(report.personalities).map(([key, bucket]) =>
      `| ${key} | ${bucket.appearances} | ${bucket.wins} | ${rate(bucket.winRate)} |`),
    '',
    '## 主路线胜率',
    '',
    '| 路线 | 选择 | 胜场 | 胜率 |',
    '| --- | ---: | ---: | ---: |',
    ...Object.entries(report.routes).map(([key, bucket]) =>
      `| ${key} | ${bucket.appearances} | ${bucket.wins} | ${rate(bucket.winRate)} |`),
    '',
  ];
  return `${lines.join('\n')}\n`;
}

export async function writeBalanceReport(
  report: BalanceMatrixReport,
  outputDirectory = resolve('.artifacts/balance'),
): Promise<void> {
  await mkdir(outputDirectory, { recursive: true });
  await Promise.all([
    writeFile(resolve(outputDirectory, 'latest.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8'),
    writeFile(resolve(outputDirectory, 'latest.md'), markdownReport(report), 'utf8'),
  ]);
}

export async function writeRouteCausalityReport(
  report: RouteCausalityReport,
  outputDirectory = resolve('.artifacts/balance'),
): Promise<void> {
  await mkdir(outputDirectory, { recursive: true });
  const rate = (value: number): string => `${(value * 100).toFixed(1)}%`;
  const markdown = [
    '# 固定路线镜像因果矩阵',
    '',
    '> 所有路线均由诊断参数固定，并完全交叉阵营身份、出生位、Bot 人格和标准/紧凑节奏；该结果仍是 Bot 数值诊断，不代表真人偏好。',
    '',
    `- 对局：${report.completedRuns}/${report.runCount} 完成`,
    `- 事件上限：${report.maximumEventCount}/100`,
    '',
    '| 路线 | 出场 | 胜场 | 胜率 |',
    '| --- | ---: | ---: | ---: |',
    ...Object.entries(report.routes).map(([route, bucket]) =>
      `| ${route} | ${bucket.appearances} | ${bucket.wins} | ${rate(bucket.winRate)} |`),
    '',
    '| 对局 | 场次 | 左胜 | 右胜 |',
    '| --- | ---: | ---: | ---: |',
    ...report.pairings.map((pairing) =>
      `| ${pairing.leftRoute} vs ${pairing.rightRoute} | ${pairing.matches} | ${pairing.leftWins} | ${pairing.rightWins} |`),
    '',
  ].join('\n');
  await Promise.all([
    writeFile(resolve(outputDirectory, 'route-causality-latest.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8'),
    writeFile(resolve(outputDirectory, 'route-causality-latest.md'), `${markdown}\n`, 'utf8'),
  ]);
}

const invokedPath = process.argv[1] === undefined ? null : pathToFileURL(resolve(process.argv[1])).href;
if (invokedPath === import.meta.url) {
  const seedsPerConfiguration = Number.parseInt(process.env.BALANCE_SEEDS ?? '25', 10);
  const report = runBalanceMatrix({ seedsPerConfiguration, maximumSeconds: 900 });
  if (
    report.runCount < 100
    || report.incompleteSeeds.length > 0
    || report.maximumEventCount > 100
    || report.completedAtThreatSeven !== report.completedRuns
  ) {
    throw new Error(`balance matrix boundary failure: ${JSON.stringify(report)}`);
  }
  await writeBalanceReport(report);
  console.info(JSON.stringify({
    runCount: report.runCount,
    completedRuns: report.completedRuns,
    durationSeconds: report.durationSeconds,
    maximumEventCount: report.maximumEventCount,
    totalSkillsUsed: report.totalSkillsUsed,
    totalRetreats: report.totalRetreats,
  }));
}
