import { describe, expect, it } from 'vitest';

import { MatchPhase } from '../../assets/scripts/battle/MatchPhase';
import {
  LocalMatchSimulation,
  type LocalMatchSnapshot,
} from '../../assets/scripts/simulation/LocalMatchSimulation';

function runFor(simulation: LocalMatchSimulation, seconds: number, step = 0.1): LocalMatchSnapshot {
  for (let elapsed = 0; elapsed < seconds; elapsed += step) simulation.update(step);
  return simulation.getSnapshot();
}

describe('LocalMatchSimulation', () => {
  it('starts a weak two-side match with a visible threat countdown', () => {
    const snapshot = new LocalMatchSimulation({ botTeams: ['red'] }).getSnapshot();

    expect(snapshot.match).toMatchObject({
      phase: MatchPhase.Gather,
      waveNumber: 1,
      threatLevel: 1,
    });
    expect(snapshot.players.blue.growth.heroScale).toBe(1);
    expect(snapshot.players.blue.armyVisualCount).toBe(2);
    expect(snapshot.players.blue.coreHp).toBe(snapshot.players.blue.maxCoreHp);
  });

  it('lets bots collect, return, auto-deposit, and complete a fixed build site', () => {
    const simulation = new LocalMatchSimulation({ botTeams: ['blue', 'red'] });
    const snapshot = runFor(simulation, 28);

    expect(snapshot.players.blue.totalDeposited).toBeGreaterThan(0);
    expect(snapshot.buildings.some((site) => site.teamId === 'blue' && site.level > 0)).toBe(true);
    expect(snapshot.events.some((event) => event.code === 'BUILD_COMPLETE')).toBe(true);
  });

  it('offers three routes and applies a visible body choice', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['red'],
      phaseDurationScale: 0.02,
    });

    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 400 && snapshot.match.phase !== MatchPhase.GrowthChoice; index += 1) {
      simulation.update(0.05);
      snapshot = simulation.getSnapshot();
    }

    expect(snapshot.pendingGrowthChoices.blue).toHaveLength(3);
    const body = snapshot.pendingGrowthChoices.blue.find((choice) => choice.route === 'body');
    if (body === undefined) throw new Error('test seed should expose the body route');
    simulation.chooseGrowth('blue', body.route);

    expect(simulation.getSnapshot().players.blue.growth.heroScale).toBeGreaterThan(1);
  });

  it('moves the human hero but keeps collection and combat automatic', () => {
    const simulation = new LocalMatchSimulation({ botTeams: ['red'] });
    const before = simulation.getSnapshot().players.blue.position;

    simulation.setMoveInput('blue', { x: 1, y: 0 });
    simulation.update(1);
    const after = simulation.getSnapshot().players.blue.position;

    expect(after.x).toBeGreaterThan(before.x);
    expect(after.y).toBe(before.y);
    expect(simulation.getSnapshot().interactionMode).toBe('proximity-only');
  });

  it('runs a deterministic bot match through final collapse to exactly one core', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.01,
      seed: 20260809,
    });
    const snapshot = runFor(simulation, 70, 0.05);
    const survivingCores = Object.values(snapshot.players).filter((player) => !player.eliminated);

    expect(snapshot.match.phase).toBe(MatchPhase.Finished);
    expect(snapshot.winnerId).not.toBeNull();
    expect(survivingCores).toHaveLength(1);
    expect(survivingCores[0].id).toBe(snapshot.winnerId);
  });

  it('enters the final objective with every undestroyed core registered', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      phaseDurationScale: 0.05,
      seed: 20260809,
    });
    let snapshot = simulation.getSnapshot();
    for (let index = 0; index < 400 && snapshot.match.phase !== MatchPhase.FinalCollapse; index += 1) {
      simulation.update(0.2);
      snapshot = simulation.getSnapshot();
    }

    expect(snapshot.match.phase).toBe(MatchPhase.FinalCollapse);
    expect(snapshot.survivingCoreIds).toEqual(['blue', 'red']);
  });

  it('creates a four-side match with four fixed bases and twelve build sites', () => {
    const simulation = new LocalMatchSimulation({
      playerCount: 4,
      botTeams: ['blue', 'red', 'amber', 'violet'],
    });
    const snapshot = simulation.getSnapshot();

    expect(snapshot.teamIds).toEqual(['blue', 'red', 'amber', 'violet']);
    expect(Object.values(snapshot.players).filter((player) => !player.eliminated)).toHaveLength(4);
    expect(snapshot.buildings).toHaveLength(12);
  });

  it('runs a four-side bot match to one surviving core', () => {
    const simulation = new LocalMatchSimulation({
      playerCount: 4,
      botTeams: ['blue', 'red', 'amber', 'violet'],
      phaseDurationScale: 0.01,
      seed: 20260809,
    });
    const snapshot = runFor(simulation, 120, 0.05);

    expect(snapshot.teamIds).toEqual(['blue', 'red', 'amber', 'violet']);
    expect(snapshot.match.phase).toBe(MatchPhase.Finished);
    expect(snapshot.match.threatLevel).toBe(7);
    expect(snapshot.survivingCoreIds).toEqual([snapshot.winnerId]);
  });

});
