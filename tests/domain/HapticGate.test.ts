import { describe, expect, it } from 'vitest';

import { canDispatchHaptic } from '../../assets/scripts/domain/HapticGate';

describe('haptic gate', () => {
  it('requires an explicit player gesture before browser haptics are dispatched', () => {
    expect(canDispatchHaptic(true, false, false)).toBe(false);
    expect(canDispatchHaptic(true, true, false)).toBe(true);
    expect(canDispatchHaptic(false, true, false)).toBe(false);
    expect(canDispatchHaptic(true, true, true)).toBe(false);
  });
});
