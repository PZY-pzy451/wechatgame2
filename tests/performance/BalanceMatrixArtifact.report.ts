import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  runBalanceMatrix,
  runRouteCausalityMatrix,
  writeBalanceReport,
  writeRouteCausalityReport,
} from '../../tools/run-balance-matrix';

describe('100-run balance matrix artifact', () => {
  it('writes a bounded real-simulation report for every release experiment cell', async () => {
    const report = runBalanceMatrix({ seedsPerConfiguration: 25, maximumSeconds: 900 });
    console.info(JSON.stringify({
      completedRuns: report.completedRuns,
      incompleteSeeds: report.incompleteSeeds,
      configurations: report.configurations,
    }));

    expect(report.runCount).toBe(100);
    expect(report.completedRuns).toBe(100);
    expect(report.incompleteSeeds).toEqual([]);
    expect(report.maximumEventCount).toBeLessThanOrEqual(100);
    expect(report.completedAtThreatSeven).toBe(100);
    for (const summary of Object.values(report.configurations)) {
      expect(summary.runCount).toBe(25);
      expect(summary.completionRate).toBe(1);
    }

    await writeBalanceReport(report, resolve('.artifacts/balance'));
    console.info(JSON.stringify({
      runCount: report.runCount,
      completedRuns: report.completedRuns,
      configurations: report.configurations,
      maximumEventCount: report.maximumEventCount,
      totalSkillsUsed: report.totalSkillsUsed,
      totalRetreats: report.totalRetreats,
    }));
  });

  it('writes the fixed-route mirrored causal diagnostic separately from natural choices', async () => {
    const report = runRouteCausalityMatrix({ seedsPerPair: 1, maximumSeconds: 900 });

    expect(report.runCount).toBe(160);
    expect(report.completedRuns).toBe(160);
    expect(report.incompleteSeeds).toEqual([]);
    expect(report.maximumEventCount).toBeLessThanOrEqual(100);
    expect(Object.values(report.routes).every((bucket) => bucket.appearances === 64)).toBe(true);
    expect(report.pairings).toHaveLength(10);

    await writeRouteCausalityReport(report, resolve('.artifacts/balance'));
  });
});
