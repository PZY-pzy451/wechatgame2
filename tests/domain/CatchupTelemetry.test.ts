import { describe, expect, it } from 'vitest';

import {
  advanceCatchupTelemetry,
  createCatchupTelemetry,
  recordCatchupBonusMaterial,
} from '../../assets/scripts/domain/CatchupTelemetry';

describe('CatchupTelemetry', () => {
  it('counts activation transitions, active time, and real bonus material without history', () => {
    let state = createCatchupTelemetry(['blue', 'red']);
    state = advanceCatchupTelemetry(state, 'blue', false, true, 1.25);
    state = advanceCatchupTelemetry(state, 'blue', true, true, 0.75);
    state = advanceCatchupTelemetry(state, 'blue', true, false, 0.5);
    state = advanceCatchupTelemetry(state, 'blue', false, true, 0.25);
    state = recordCatchupBonusMaterial(state, 'blue', 3.3);

    expect(state.teams.blue).toEqual({
      activations: 2,
      activeSeconds: 2.25,
      bonusMaterialCollected: 3.3,
      everActivated: true,
    });
    expect(state.teams.red).toEqual({
      activations: 0,
      activeSeconds: 0,
      bonusMaterialCollected: 0,
      everActivated: false,
    });
    expect(Object.keys(state.teams)).toEqual(['blue', 'red', 'amber', 'violet']);
    expect('events' in state).toBe(false);
  });

  it('ignores inactive teams and rejects invalid time or bonus amounts', () => {
    const state = createCatchupTelemetry(['blue', 'red']);
    expect(advanceCatchupTelemetry(state, 'amber', false, true, 1)).toBe(state);
    expect(recordCatchupBonusMaterial(state, 'amber', 4)).toBe(state);
    expect(() => advanceCatchupTelemetry(state, 'blue', false, true, -1)).toThrow(RangeError);
    expect(() => recordCatchupBonusMaterial(state, 'blue', Number.NaN)).toThrow(RangeError);
  });
});
