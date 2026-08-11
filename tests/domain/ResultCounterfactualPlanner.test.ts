import { describe, expect, it } from 'vitest';

import { planResultCounterfactual } from '../../assets/scripts/domain/ResultCounterfactualPlanner';

const totals = {
  collected: 0,
  deposited: 0,
  dropped: 0,
  largestSingleDrop: 0,
  defeats: 0,
  skillsUsed: 0,
  retreats: 0,
  growthChoices: 0,
  buildsCompleted: 0,
  buildingUpgrades: 0,
  formStageUps: 0,
  buildCommitments: 0,
  recoveryObjectivesAssigned: 0,
  recoveryObjectivesReached: 0,
};

const growthDecision = {
  choices: 0,
  playerChoices: 0,
  botChoices: 0,
  timeouts: 0,
  totalDecisionSeconds: 0,
  cardSlotCounts: [0, 0, 0] as const,
};

describe('planResultCounterfactual', () => {
  it('uses the actual largest single drop as the strongest bounded loss evidence', () => {
    expect(planResultCounterfactual({
      outcome: 'defeat',
      totals: { ...totals, dropped: 31, largestSingleDrop: 19, defeats: 2 },
      growthDecision,
    })).toEqual({
      evidence: 'largest-drop',
      text: '提前一次归城，可少暴露19资源',
    });
  });

  it('calls out an observed timeout before offering generic advice', () => {
    expect(planResultCounterfactual({
      outcome: 'defeat',
      totals,
      growthDecision: { ...growthDecision, choices: 1, timeouts: 1, cardSlotCounts: [0, 1, 0] },
    }).text).toBe('倒数前确认成长，避免系统代选');
  });

  it('uses a completed build as positive evidence after victory', () => {
    expect(planResultCounterfactual({
      outcome: 'victory',
      totals: { ...totals, buildsCompleted: 2, buildCommitments: 1 },
      growthDecision,
    })).toEqual({
      evidence: 'built-defense',
      text: '本局建成2处防线，继续挑战更高威胁',
    });
  });
});
