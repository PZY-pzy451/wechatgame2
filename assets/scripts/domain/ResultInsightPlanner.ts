import type {
  PlaytestTeamId,
  PlaytestTelemetrySnapshot,
} from './PlaytestTelemetry';

export interface ResultInsightSnapshot {
  readonly winnerId: string | null;
  readonly playtestTelemetry: PlaytestTelemetrySnapshot;
}

interface RankedInsight {
  readonly priority: number;
  readonly text: string;
}

export function planResultInsights(
  snapshot: ResultInsightSnapshot,
  teamId: PlaytestTeamId,
): readonly string[] {
  const totals = snapshot.playtestTelemetry.totals[teamId];
  const resultLine = snapshot.winnerId === teamId
    ? '界心存活到最后，守界成功'
    : snapshot.winnerId === null
      ? '胜负未决，界心仍是生存关键'
      : '界心被摧毁，本局遭到淘汰';
  const candidates: RankedInsight[] = [];

  if (totals.dropped > 0 || totals.defeats > 0) {
    candidates.push({
      priority: 100 + totals.dropped,
      text: `被击倒${totals.defeats}次，掉落${Math.floor(totals.dropped)}资源`,
    });
  }
  if (totals.buildsCompleted > 0) {
    candidates.push({
      priority: 90 + totals.buildsCompleted,
      text: `建成${totals.buildsCompleted}处工地，防线逐步成型`,
    });
  }
  if (totals.growthChoices > 0) {
    candidates.push({
      priority: 80 + totals.growthChoices,
      text: `完成${totals.growthChoices}次成长选择，构筑已成型`,
    });
  }
  if (totals.deposited >= 20) {
    candidates.push({
      priority: 70 + Math.min(20, totals.deposited / 10),
      text: `回城投放${Math.floor(totals.deposited)}资源，推动建设`,
    });
  }
  if (totals.retreats > 0) {
    candidates.push({
      priority: 60 + totals.retreats,
      text: `主动撤回${totals.retreats}次，降低携带风险`,
    });
  }
  if (candidates.length === 0) {
    candidates.push({ priority: 0, text: '资源与建设链仍在起步阶段' });
  }

  return [
    resultLine,
    ...candidates
      .sort((left, right) => right.priority - left.priority || left.text.localeCompare(right.text))
      .slice(0, 2)
      .map((candidate) => candidate.text),
  ];
}
