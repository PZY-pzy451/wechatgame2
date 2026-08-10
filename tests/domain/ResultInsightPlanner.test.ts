import { describe, expect, it } from 'vitest';
import {
  createPlaytestTelemetry,
  recordPlaytestEvent,
  type PlaytestTelemetryEvent,
} from '../../assets/scripts/domain/PlaytestTelemetry';
import { planResultInsights } from '../../assets/scripts/domain/ResultInsightPlanner';

function snapshot(winnerId: 'blue' | 'red' | null, events: readonly PlaytestTelemetryEvent[] = []) {
  return {
    winnerId,
    playtestTelemetry: events.reduce(
      recordPlaytestEvent,
      createPlaytestTelemetry(['blue', 'red']),
    ),
  };
}

describe('planResultInsights', () => {
  it('summarizes heavy defeat and drop as a causal loss insight', () => {
    const insights = planResultInsights(snapshot('red', [
      { code: 'PLAYER_DEFEATED', atSeconds: 10, teamId: 'blue' },
      { code: 'RESOURCE_DROPPED', atSeconds: 10, teamId: 'blue', value: 18 },
      { code: 'PLAYER_DEFEATED', atSeconds: 25, teamId: 'blue' },
      { code: 'RESOURCE_DROPPED', atSeconds: 25, teamId: 'blue', value: 12 },
    ]), 'blue');

    expect(insights[0]).toContain('界心');
    expect(insights.some((line) => line.includes('掉落30'))).toBe(true);
  });

  it('recognizes completed construction and growth choices', () => {
    const insights = planResultInsights(snapshot('blue', [
      { code: 'BUILD_COMPLETE', atSeconds: 12, teamId: 'blue' },
      { code: 'BUILD_COMPLETE', atSeconds: 22, teamId: 'blue' },
      { code: 'GROWTH_APPLIED', atSeconds: 30, teamId: 'blue' },
    ]), 'blue');

    expect(insights.some((line) => line.includes('建成2处'))).toBe(true);
    expect(insights.some((line) => line.includes('成长选择'))).toBe(true);
  });

  it('returns a safe fallback when no tracked behavior occurred', () => {
    const insights = planResultInsights(snapshot(null), 'blue');
    expect(insights).toContain('资源与建设链仍在起步阶段');
  });

  it('returns one to three short deterministic lines for win and loss', () => {
    const win = planResultInsights(snapshot('blue'), 'blue');
    const loss = planResultInsights(snapshot('red'), 'blue');
    expect(win[0]).toContain('守界成功');
    expect(loss[0]).toContain('界心被摧毁');
    for (const lines of [win, loss]) {
      expect(lines.length).toBeGreaterThanOrEqual(1);
      expect(lines.length).toBeLessThanOrEqual(3);
      for (const line of lines) expect(Array.from(line).length).toBeLessThanOrEqual(28);
    }
  });
});
