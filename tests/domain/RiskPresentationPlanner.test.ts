import { describe, expect, it } from 'vitest';

import { deriveRiskPresentation } from '../../assets/scripts/domain/RiskPresentationPlanner';

describe('deriveRiskPresentation', () => {
  it('turns a late return into breaking pack and late route semantics', () => {
    expect(deriveRiskPresentation({
      carriedAmount: 80,
      capacity: 100,
      distanceToHome: 538,
      remainingSeconds: 3,
      moveSpeed: 215,
      depositRadius: 108,
      dropRate: 0.35,
    })).toMatchObject({
      droppedAmount: 28,
      lossAmount: 28,
      returnSeconds: 2,
      timeMarginSeconds: 1,
      returnProgress: 2 / 3,
      packState: 'breaking',
      routeState: 'late',
      severity: 'danger',
    });
  });

  it('keeps an empty pack visually empty even when far from home', () => {
    expect(deriveRiskPresentation({
      carriedAmount: 0,
      capacity: 100,
      distanceToHome: 538,
      remainingSeconds: 1,
    })).toMatchObject({
      lossAmount: 0,
      packState: 'empty',
      routeState: 'clear',
      severity: 'empty',
    });
  });

  it('maps safe and caution to distinct pack and route shapes', () => {
    const safe = deriveRiskPresentation({
      carriedAmount: 20,
      capacity: 100,
      distanceToHome: 323,
      remainingSeconds: 20,
    });
    const caution = deriveRiskPresentation({
      carriedAmount: 80,
      capacity: 100,
      distanceToHome: 323,
      remainingSeconds: 20,
    });

    expect(safe).toMatchObject({ packState: 'intact', routeState: 'clear' });
    expect(caution).toMatchObject({ packState: 'cracked', routeState: 'tight' });
  });

  it('keeps zero-time progress finite and clamped', () => {
    const presentation = deriveRiskPresentation({
      carriedAmount: 50,
      capacity: 100,
      distanceToHome: 538,
      remainingSeconds: 0,
    });

    expect(Number.isFinite(presentation.returnProgress)).toBe(true);
    expect(presentation.returnProgress).toBe(1);
    expect(presentation.timeMarginSeconds).toBe(-2);
  });
});
