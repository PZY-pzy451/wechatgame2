import { describe, expect, it } from 'vitest';

import {
  BotBrain,
  type BotObservation,
} from '../../assets/scripts/ai/BotBrain';

const baseObservation = (overrides: Partial<BotObservation> = {}): BotObservation => ({
  carriedAmount: 20,
  carryCapacity: 100,
  healthRatio: 1,
  distanceToHome: 140,
  secondsUntilAssault: 30,
  baseThreat: 0,
  visibleResources: [
    { id: 'material-near', kind: 'normal', distance: 60, value: 35, enabled: true },
    { id: 'soul-far', kind: 'rare', distance: 130, value: 60, enabled: true },
  ],
  visibleEnemies: [],
  ...overrides,
});

describe('economy BotBrain', () => {
  it('returns home when backpack fill crosses its risk threshold', () => {
    const brain = new BotBrain('economy', { visionRadius: 240 });
    const decision = brain.decide(baseObservation({ carriedAmount: 78 }));

    expect(decision).toMatchObject({ action: 'returnHome', targetId: 'own-deposit' });
    expect(decision.reasons).toContain('backpack-risk');
  });

  it('collects the best visible value per travel cost while the wave clock is safe', () => {
    const brain = new BotBrain('economy', { visionRadius: 240 });
    const decision = brain.decide(baseObservation());

    expect(decision).toMatchObject({ action: 'collect', targetId: 'material-near' });
    expect(decision.interactionMode).toBe('proximity-only');
  });

  it('defends when its observed base threat dominates economy value', () => {
    const brain = new BotBrain('economy', { visionRadius: 240 });
    expect(brain.decide(baseObservation({ baseThreat: 0.9 })).action).toBe('defendBase');
  });
});

describe('raider BotBrain', () => {
  it('pursues a visible enemy carrying high resources', () => {
    const brain = new BotBrain('raider', { visionRadius: 220 });
    const decision = brain.decide(
      baseObservation({
        visibleEnemies: [
          { id: 'low-pack', distance: 50, carriedAmount: 5, healthRatio: 1, eliminated: false },
          { id: 'rich-pack', distance: 80, carriedAmount: 90, healthRatio: 0.8, eliminated: false },
        ],
      }),
    );

    expect(decision).toMatchObject({ action: 'raid', targetId: 'rich-pack' });
    expect(decision.reasons).toContain('visible-carried-value');
  });

  it('cannot score enemies outside configured vision even if supplied by the simulation', () => {
    const brain = new BotBrain('raider', { visionRadius: 100 });
    const decision = brain.decide(
      baseObservation({
        visibleEnemies: [
          { id: 'hidden-rich', distance: 101, carriedAmount: 999, healthRatio: 0.1, eliminated: false },
        ],
      }),
    );

    expect(decision.targetId).not.toBe('hidden-rich');
    expect(decision.scoredOptions.some((option) => option.targetId === 'hidden-rich')).toBe(false);
  });

  it('uses stable target ids to break equal-score ties deterministically', () => {
    const brain = new BotBrain('raider', { visionRadius: 220 });
    const decision = brain.decide(
      baseObservation({
        visibleEnemies: [
          { id: 'enemy-b', distance: 70, carriedAmount: 80, healthRatio: 1, eliminated: false },
          { id: 'enemy-a', distance: 70, carriedAmount: 80, healthRatio: 1, eliminated: false },
        ],
      }),
    );

    expect(decision.targetId).toBe('enemy-a');
  });
});
