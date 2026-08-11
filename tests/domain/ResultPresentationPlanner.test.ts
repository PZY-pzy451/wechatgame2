import { describe, expect, it } from 'vitest';

import { planResultPresentation } from '../../assets/scripts/domain/ResultPresentationPlanner';

const quietTotals = {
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

const quietGrowthDecision = {
  choices: 0,
  playerChoices: 0,
  botChoices: 0,
  timeouts: 0,
  totalDecisionSeconds: 0,
  cardSlotCounts: [0, 0, 0] as const,
};

describe('planResultPresentation', () => {
  it('turns a win into a radiant final-city ceremony', () => {
    const plan = planResultPresentation({
      winnerId: 'blue',
      teamId: 'blue',
      baseTier: 3,
      heroScale: 1.55,
      armyVisualCount: 20,
      totals: { ...quietTotals, deposited: 120, growthChoices: 5, buildsCompleted: 4 },
      growthDecision: quietGrowthDecision,
    });

    expect(plan).toMatchObject({
      outcome: 'victory',
      emblem: 'radiant-core',
      coreTier: 3,
      bannerCount: 3,
      armySilhouetteCount: 8,
      causeGlyphs: ['built-defense', 'formed-build'],
    });
    expect(plan.growthBeats.map(({ kind, tier }) => [kind, tier])).toEqual([
      ['hero', 3], ['army', 3], ['core', 3],
    ]);
  });

  it('shows the broken core and the strongest actionable loss cause', () => {
    const plan = planResultPresentation({
      winnerId: 'red',
      teamId: 'blue',
      baseTier: 1,
      heroScale: 1,
      armyVisualCount: 2,
      totals: { ...quietTotals, dropped: 44, largestSingleDrop: 44, defeats: 3 },
      growthDecision: quietGrowthDecision,
    });

    expect(plan).toMatchObject({
      outcome: 'defeat',
      emblem: 'shattered-core',
      bannerCount: 0,
      causeGlyphs: ['lost-cargo', 'broken-line'],
      nextHint: '提前一次归城，可少暴露44资源',
    });
  });

  it('uses a sealed neutral ending when no winner exists', () => {
    expect(planResultPresentation({
      winnerId: null,
      teamId: 'blue',
      baseTier: 2,
      heroScale: 1.15,
      armyVisualCount: 6,
      totals: quietTotals,
      growthDecision: quietGrowthDecision,
    })).toMatchObject({ outcome: 'stalemate', emblem: 'sealed-core', bannerCount: 1 });
  });
});
