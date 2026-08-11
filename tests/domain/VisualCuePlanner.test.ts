import { describe, expect, it } from 'vitest';

import { planVisualCues } from '../../assets/scripts/domain/VisualCuePlanner';
import type { LocalMatchEvent, MatchEventCode } from '../../assets/scripts/simulation/LocalMatchSimulation';

function resourceEvent(
  serial: number,
  atSeconds: number,
  code: MatchEventCode,
  resourceType: 'material' | 'soul',
  value: number,
  sourceId = 'source',
  targetId = 'target',
): LocalMatchEvent {
  return {
    serial,
    atSeconds,
    code,
    message: '',
    value,
    resourceType,
    sourceId,
    targetId,
    sourcePosition: { x: 1, y: 2 },
    targetPosition: { x: 3, y: 4 },
  };
}

describe('visual cue planner', () => {
  it('merges only equivalent resource transfers inside 0.1 seconds', () => {
    const cues = planVisualCues([
      resourceEvent(1, 1, 'COLLECT', 'material', 2),
      resourceEvent(2, 1.08, 'COLLECT', 'material', 3),
      resourceEvent(3, 1.09, 'COLLECT', 'soul', 4),
      resourceEvent(4, 1.18, 'COLLECT', 'material', 5),
    ], 0);

    expect(cues).toHaveLength(3);
    expect(cues[0]).toMatchObject({
      kind: 'collect-token',
      amount: 5,
      eventSerials: [1, 2],
      duration: 0.28,
    });
  });

  it('plans deposit, building absorption, and completion in serial order', () => {
    const cues = planVisualCues([
      resourceEvent(8, 2.2, 'BUILD_FUNDED', 'soul', 4),
      {
        serial: 9,
        atSeconds: 2.4,
        code: 'BUILD_COMPLETE',
        message: '',
        value: 1,
        sourceId: 'site',
        targetId: 'site',
        sourcePosition: { x: 5, y: 6 },
        targetPosition: { x: 5, y: 6 },
      },
      resourceEvent(7, 2, 'DEPOSIT', 'material', 6),
    ], 6);

    expect(cues.map((cue) => cue.kind)).toEqual([
      'deposit-token',
      'build-token',
      'build-complete',
    ]);
    expect(cues.map((cue) => cue.duration)).toEqual([0.38, 0.32, 0.65]);
    expect(planVisualCues([resourceEvent(7, 2, 'DEPOSIT', 'material', 6)], 7)).toEqual([]);
  });

  it('stages a defeat drop as an outward burst before any pickup transfer', () => {
    const cues = planVisualCues([
      resourceEvent(10, 3, 'RESOURCE_DROPPED', 'material', 12, 'red', 'drop-1-material'),
    ], 9);

    expect(cues).toEqual([
      expect.objectContaining({
        kind: 'drop-burst',
        amount: 12,
        from: { x: 1, y: 2 },
        to: { x: 3, y: 4 },
        duration: 0.42,
      }),
    ]);
  });

  it('stages a resource-driven form transformation without requiring a resource type', () => {
    const cues = planVisualCues([{
      serial: 11,
      atSeconds: 4,
      code: 'FORM_STAGE_UP',
      message: '',
      teamId: 'blue',
      value: 2,
      sourceId: 'blue-core',
      targetId: 'blue',
      sourcePosition: { x: -100, y: 0 },
      targetPosition: { x: -40, y: 10 },
    }], 10);

    expect(cues).toEqual([
      expect.objectContaining({
        kind: 'form-transform',
        amount: 2,
        duration: 0.78,
      }),
    ]);
  });
});
