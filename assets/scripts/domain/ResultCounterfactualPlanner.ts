import type { GrowthDecisionTotals, PlaytestTotals } from './PlaytestTelemetry';

export type ResultCounterfactualEvidence =
  | 'largest-drop'
  | 'growth-timeout'
  | 'unfinished-recovery'
  | 'missing-commitment'
  | 'unused-skill'
  | 'built-defense'
  | 'growth-owned'
  | 'generic-next-step';

export interface ResultCounterfactualInput {
  readonly outcome: 'victory' | 'defeat' | 'stalemate';
  readonly totals: PlaytestTotals;
  readonly growthDecision: GrowthDecisionTotals;
}

export interface ResultCounterfactualPlan {
  readonly evidence: ResultCounterfactualEvidence;
  readonly text: string;
}

export function planResultCounterfactual(
  input: ResultCounterfactualInput,
): ResultCounterfactualPlan {
  const { totals, growthDecision } = input;
  if (input.outcome === 'victory') {
    if (totals.buildsCompleted > 0) {
      return {
        evidence: 'built-defense',
        text: `本局建成${totals.buildsCompleted}处防线，继续挑战更高威胁`,
      };
    }
    if (growthDecision.playerChoices > 0) {
      return { evidence: 'growth-owned', text: '本局主动定下成长，继续验证这条路线' };
    }
    return { evidence: 'generic-next-step', text: '继续挑战更高威胁' };
  }

  if (totals.largestSingleDrop > 0) {
    return {
      evidence: 'largest-drop',
      text: `提前一次归城，可少暴露${Math.floor(totals.largestSingleDrop)}资源`,
    };
  }
  if (growthDecision.timeouts > 0) {
    return { evidence: 'growth-timeout', text: '倒数前确认成长，避免系统代选' };
  }
  if (totals.recoveryObjectivesAssigned > totals.recoveryObjectivesReached) {
    return { evidence: 'unfinished-recovery', text: '复苏后先抵达青色目标，重接行动链' };
  }
  if (totals.buildCommitments === 0 && totals.buildsCompleted === 0) {
    return { evidence: 'missing-commitment', text: '靠近一处工地，锁定10秒优先建设' };
  }
  if (totals.skillsUsed === 0 && totals.growthChoices > 0) {
    return { evidence: 'unused-skill', text: '成长后主动释放一次路线战技' };
  }
  return { evidence: 'generic-next-step', text: '下一局更早把资源投入界心' };
}
