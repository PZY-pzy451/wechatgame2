import { describe, expect, it } from 'vitest';

import { planBuildFeedback } from '../../assets/scripts/domain/BuildFeedbackPlanner';

const BASE = {
  buildingId: 'tower-blue',
  isOwned: true,
  isPreferred: true,
  phase: 'funding' as const,
  level: 0,
  progressRatio: 0,
  ftueCue: null,
  events: [],
  nowSeconds: 4,
};

describe('BuildFeedbackPlanner', () => {
  it('hides every build beacon while FTUE points at resources or home', () => {
    expect(planBuildFeedback({
      ...BASE,
      ftueCue: { stage: 'resource', targetId: 'material-1', target: { x: 0, y: 0 } },
    }).beacon).toBe('hidden');
    expect(planBuildFeedback({
      ...BASE,
      ftueCue: { stage: 'home', targetId: 'blue-home', target: { x: 0, y: 0 } },
    }).beacon).toBe('hidden');
  });

  it('makes only the FTUE building target primary', () => {
    const cue = { stage: 'building' as const, targetId: 'tower-blue', target: { x: 0, y: 0 } };

    expect(planBuildFeedback({ ...BASE, ftueCue: cue }).beacon).toBe('primary');
    expect(planBuildFeedback({
      ...BASE,
      buildingId: 'barracks-blue',
      ftueCue: cue,
    }).beacon).toBe('secondary');
  });

  it('shows the preferred unfinished site outside FTUE', () => {
    expect(planBuildFeedback(BASE).beacon).toBe('primary');
    expect(planBuildFeedback({ ...BASE, isPreferred: false }).beacon).toBe('secondary');
    expect(planBuildFeedback({ ...BASE, isPreferred: false, isDelayed: true }).beacon).toBe('delayed');
  });

  it('holds accepted feedback for exactly 0.42 seconds after a matching event', () => {
    const events = [{
      code: 'BUILD_PRIORITY_CHANGED' as const,
      teamId: 'blue',
      targetId: 'tower-blue',
      atSeconds: 3.8,
    }];
    const accepted = planBuildFeedback({ ...BASE, events });
    const expired = planBuildFeedback({
      ...BASE,
      events: [{ ...events[0], atSeconds: 3.57 }],
    });

    expect(accepted.beacon).toBe('accepted');
    expect(accepted.acceptedProgress).toBeCloseTo(1 - 0.2 / 0.42, 6);
    expect(expired.beacon).toBe('primary');
    expect(expired.acceptedProgress).toBe(0);
  });

  it('ignores other teams and other target ids', () => {
    const event = {
      code: 'BUILD_PRIORITY_CHANGED' as const,
      teamId: 'red',
      targetId: 'tower-blue',
      atSeconds: 3.9,
    };
    expect(planBuildFeedback({ ...BASE, events: [event] }).beacon).toBe('primary');
    expect(planBuildFeedback({
      ...BASE,
      events: [{ ...event, teamId: 'blue', targetId: 'barracks-blue' }],
    }).beacon).toBe('primary');
  });

  it('hides enemy and completed sites', () => {
    expect(planBuildFeedback({ ...BASE, isOwned: false }).beacon).toBe('hidden');
    expect(planBuildFeedback({ ...BASE, phase: 'complete', level: 1 }).beacon).toBe('hidden');
  });

  it.each([
    ['funding', 0, 'foundation'],
    ['building', 0.25, 'scaffold'],
    ['building', 0.75, 'structure'],
    ['upgrading', 0.25, 'scaffold'],
    ['upgrading', 0.75, 'structure'],
    ['complete', 1, 'complete'],
  ] as const)('maps %s at %s to %s', (phase, progressRatio, expected) => {
    expect(planBuildFeedback({
      ...BASE,
      phase,
      level: phase === 'upgrading' || phase === 'complete' ? 1 : 0,
      progressRatio,
    }).constructionStage).toBe(expected);
  });
});
