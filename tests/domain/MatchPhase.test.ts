import { describe, expect, it } from 'vitest';

import { MatchDirector } from '../../assets/scripts/battle/MatchDirector';
import { MatchPhase } from '../../assets/scripts/battle/MatchPhase';
import type { MatchRules } from '../../assets/scripts/domain/MatchRules';

const rules: MatchRules = {
  playerCount: 2,
  waveCount: 2,
  mapScale: 0.65,
  gatherSeconds: 10,
  finalSeconds: 20,
  threatLevels: [1, 7],
};

const createDirector = (): MatchDirector =>
  new MatchDirector(rules, {
    warningSeconds: 8,
    growthChoiceSeconds: 6,
    assaultSecondsByThreat: { 1: 4, 7: 9 },
  });

describe('MatchDirector', () => {
  it('supports a longer first growth decision without changing later clocks', () => {
    const director = new MatchDirector(rules, {
      warningSeconds: 8,
      growthChoiceSeconds: 6,
      firstGrowthChoiceSeconds: 12,
      assaultSecondsByThreat: { 1: 4, 7: 9 },
    });

    director.advance(10 + 8 + 4);
    expect(director.getSnapshot()).toMatchObject({
      phase: MatchPhase.GrowthChoice,
      waveNumber: 1,
      remainingSeconds: 12,
    });
    director.advance(12 + 10 + 8 + 9);
    expect(director.getSnapshot()).toMatchObject({
      phase: MatchPhase.GrowthChoice,
      waveNumber: 2,
      remainingSeconds: 6,
    });
  });

  it('starts with the first gather countdown as the only phase clock', () => {
    expect(createDirector().getSnapshot()).toEqual({
      phase: MatchPhase.Gather,
      waveNumber: 1,
      threatLevel: 1,
      remainingSeconds: 10,
    });
  });

  it('transitions deterministically through gather, warning, assault, and growth', () => {
    const director = createDirector();
    director.advance(10);
    expect(director.getSnapshot()).toMatchObject({
      phase: MatchPhase.Warning,
      remainingSeconds: 8,
    });

    director.advance(8);
    expect(director.getSnapshot()).toMatchObject({
      phase: MatchPhase.Assault,
      remainingSeconds: 4,
    });

    director.advance(4);
    expect(director.getSnapshot()).toMatchObject({
      phase: MatchPhase.GrowthChoice,
      remainingSeconds: 6,
    });

    director.advance(6);
    expect(director.getSnapshot()).toEqual({
      phase: MatchPhase.Gather,
      waveNumber: 2,
      threatLevel: 7,
      remainingSeconds: 10,
    });
  });

  it('carries a large delta across transitions without losing time', () => {
    const director = createDirector();
    director.advance(23);
    expect(director.getSnapshot()).toEqual({
      phase: MatchPhase.GrowthChoice,
      waveNumber: 1,
      threatLevel: 1,
      remainingSeconds: 5,
    });
  });

  it('enters final collapse after the last growth choice and does not auto-finish', () => {
    const director = createDirector();
    director.advance(10 + 8 + 4 + 6 + 10 + 8 + 9 + 6);
    expect(director.getSnapshot()).toEqual({
      phase: MatchPhase.FinalCollapse,
      waveNumber: 2,
      threatLevel: 7,
      remainingSeconds: 20,
    });

    director.advance(25);
    expect(director.getSnapshot()).toMatchObject({
      phase: MatchPhase.FinalCollapse,
      remainingSeconds: 0,
    });
  });

  it('finishes explicitly whenever external core resolution finds the last city', () => {
    const director = createDirector();

    director.finish();

    expect(director.getSnapshot()).toMatchObject({
      phase: MatchPhase.Finished,
      remainingSeconds: 0,
    });
  });

  it('publishes immutable snapshots and releases unsubscribed listeners', () => {
    const director = createDirector();
    const received = [] as ReturnType<MatchDirector['getSnapshot']>[];
    const unsubscribe = director.subscribe((snapshot) => received.push(snapshot));
    expect(received).toHaveLength(1);

    director.advance(10);
    expect(received).toHaveLength(2);

    unsubscribe();
    director.advance(8);
    expect(received).toHaveLength(2);
  });
});
