import { performance } from 'node:perf_hooks';

import { describe, expect, it } from 'vitest';

import { MatchPhase } from '../../assets/scripts/battle/MatchPhase';
import { PRESENTATION_POOL_BUDGETS } from '../../assets/scripts/presentation/art/ActorAssetMapping';
import { LocalMatchSimulation } from '../../assets/scripts/simulation/LocalMatchSimulation';

describe('15-minute automated local match', () => {
  it('keeps repeated state bounded and becomes immutable after the final result', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      seed: 20260809,
    });
    const checkpoints = new Set([60, 300, 600, 900]);
    const samples: Array<Record<string, unknown>> = [];
    let maximumMonsters = 0;
    let maximumSquadSprites = 0;
    let highestThreatLevel = 1;
    const started = performance.now();

    for (let scheduledTenths = 1; scheduledTenths <= 9000; scheduledTenths += 1) {
      simulation.update(0.1);
      const snapshot = simulation.getSnapshot();
      maximumMonsters = Math.max(maximumMonsters, snapshot.monsters.length);
      maximumSquadSprites = Math.max(
        maximumSquadSprites,
        snapshot.teamIds.reduce((total, teamId) => total + snapshot.players[teamId].armyVisualCount, 0),
      );
      highestThreatLevel = Math.max(highestThreatLevel, snapshot.match.threatLevel);
      const scheduledSeconds = scheduledTenths / 10;
      if (checkpoints.has(scheduledSeconds)) {
        samples.push({
          scheduledSeconds,
          matchSeconds: Number(snapshot.elapsedSeconds.toFixed(1)),
          phase: snapshot.match.phase,
          wave: snapshot.match.waveNumber,
          monsters: snapshot.monsters.length,
          events: snapshot.events.length,
          winnerId: snapshot.winnerId,
        });
      }
    }

    const finalSnapshot = simulation.getSnapshot();
    const stableState = JSON.stringify(finalSnapshot);
    for (let index = 0; index < 1000; index += 1) simulation.update(0.1);

    console.info(JSON.stringify({
      simulatedSeconds: 900,
      runtimeMilliseconds: Number((performance.now() - started).toFixed(1)),
      finalPhase: finalSnapshot.match.phase,
      finalWinnerId: finalSnapshot.winnerId,
      survivingCores: Object.values(finalSnapshot.players).filter((player) => !player.eliminated).length,
      maximumMonsters,
      highestThreatLevel,
      samples,
    }));

    expect(finalSnapshot.match.phase).toBe(MatchPhase.Finished);
    expect(finalSnapshot.winnerId).not.toBeNull();
    expect(Object.values(finalSnapshot.players).filter((player) => !player.eliminated)).toHaveLength(1);
    expect(finalSnapshot.events.length).toBeLessThanOrEqual(100);
    expect(maximumMonsters).toBeLessThanOrEqual(PRESENTATION_POOL_BUDGETS.monster);
    expect(maximumSquadSprites).toBeLessThanOrEqual(PRESENTATION_POOL_BUDGETS.squad);
    expect(highestThreatLevel).toBe(7);
    expect(JSON.stringify(simulation.getSnapshot())).toBe(stableState);

  });

  it('keeps the four-side five-wave match bounded through threat seven', () => {
    const simulation = new LocalMatchSimulation({
      playerCount: 4,
      botTeams: ['blue', 'red', 'amber', 'violet'],
      seed: 20260809,
    });
    let maximumMonsters = 0;
    let maximumSquadSprites = 0;

    for (let scheduledTenths = 1; scheduledTenths <= 9000; scheduledTenths += 1) {
      simulation.update(0.1);
      const current = simulation.getSnapshot();
      maximumMonsters = Math.max(maximumMonsters, current.monsters.length);
      maximumSquadSprites = Math.max(
        maximumSquadSprites,
        current.teamIds.reduce((total, teamId) => total + current.players[teamId].armyVisualCount, 0),
      );
    }

    const snapshot = simulation.getSnapshot();
    expect(snapshot.match.phase).toBe(MatchPhase.Finished);
    expect(snapshot.match.waveNumber).toBe(5);
    expect(snapshot.match.threatLevel).toBe(7);
    expect(snapshot.survivingCoreIds).toEqual([snapshot.winnerId]);
    expect(snapshot.events.length).toBeLessThanOrEqual(100);
    expect(maximumMonsters).toBeLessThanOrEqual(PRESENTATION_POOL_BUDGETS.monster);
    expect(maximumSquadSprites).toBeLessThanOrEqual(PRESENTATION_POOL_BUDGETS.squad);

    console.info(JSON.stringify({
      mode: 'four-side',
      simulatedSeconds: 900,
      matchSeconds: Number(snapshot.elapsedSeconds.toFixed(1)),
      winnerId: snapshot.winnerId,
      maximumMonsters,
    }));
  });

  it('finishes the four-side compact QA experiment inside its target session window', () => {
    const simulation = new LocalMatchSimulation({
      playerCount: 4,
      botTeams: ['blue', 'red', 'amber', 'violet'],
      seed: 20260809,
      paceProfile: 'compact',
    });
    for (let scheduledTenths = 1; scheduledTenths <= 7_000; scheduledTenths += 1) {
      simulation.update(0.1);
    }

    const snapshot = simulation.getSnapshot();
    expect(snapshot.match.phase).toBe(MatchPhase.Finished);
    expect(snapshot.elapsedSeconds).toBeGreaterThan(400);
    expect(snapshot.elapsedSeconds).toBeLessThan(560);
    expect(snapshot.paceProfile).toBe('compact');
  });
});
