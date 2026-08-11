import { describe, expect, it } from 'vitest';

import { simulationDelta } from '../../assets/scripts/domain/RuntimeActivity';

describe('runtime activity', () => {
  it('freezes simulation while hidden and caps resume spikes', () => {
    expect(simulationDelta(1 / 60, false)).toBeCloseTo(1 / 60);
    expect(simulationDelta(3.5, false)).toBe(0.2);
    expect(simulationDelta(3.5, true)).toBe(0);
    expect(simulationDelta(-1, false)).toBe(0);
    expect(simulationDelta(1 / 60, false, 4)).toBeCloseTo(1 / 15);
  });
});
