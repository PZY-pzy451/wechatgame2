import { describe, expect, it } from 'vitest';

import { createPlaytestReport } from '../../assets/scripts/domain/PlaytestReport';
import { LocalMatchSimulation } from '../../assets/scripts/simulation/LocalMatchSimulation';

describe('PlaytestReport', () => {
  it('exports fixed aggregate evidence without names, positions, inputs, or event history', () => {
    const simulation = new LocalMatchSimulation({
      botTeams: ['blue', 'red'],
      seed: 11,
      paceProfile: 'compact',
    });
    for (let index = 0; index < 2_400; index += 1) simulation.update(0.1);

    const report = createPlaytestReport(simulation.getSnapshot());
    expect(report).toMatchObject({
      schemaVersion: 2,
      source: 'local-qa-snapshot',
      simulationEvidenceOnly: true,
      match: {
        paceProfile: 'compact',
        playerCount: 2,
        elapsedSeconds: 240,
        waveNumber: expect.any(Number),
        threatLevel: expect.any(Number),
      },
      teams: {
        blue: { active: true, personality: 'economy' },
        red: { active: true, personality: 'raider' },
        amber: { active: false },
        violet: { active: false },
      },
    });
    expect(report.teams.blue.telemetry.collected).toBeGreaterThan(0);
    expect(report.teams.blue.growthDecision.choices).toBeGreaterThan(0);
    expect(report.teams.blue.catchup.activations).toBe(
      simulation.getSnapshot().playtestTelemetry.catchup.blue.activations,
    );
    expect(report.teams.blue.catchup.activeSeconds).toBeCloseTo(
      simulation.getSnapshot().playtestTelemetry.catchup.blue.activeSeconds,
    );
    expect(report.teams.blue.catchup.activations).toBeGreaterThanOrEqual(0);
    expect(report.teams.blue.routeLevels).toEqual(
      simulation.getSnapshot().players.blue.growth.levels,
    );

    const serialized = JSON.stringify(report);
    for (const forbidden of ['displayName', 'position', 'moveInput', 'events', 'pendingGrowthChoices']) {
      expect(serialized).not.toContain(forbidden);
    }
  });
});
