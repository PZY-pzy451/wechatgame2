import { describe, expect, it } from 'vitest';

import {
  deriveFacing,
  resolveLocomotionAction,
} from '../../assets/scripts/domain/PresentationState';

describe('presentation state', () => {
  it('uses the dominant movement axis and keeps the fallback while stationary', () => {
    expect(deriveFacing({ x: 0, y: 0 }, { x: 8, y: 2 }, 'down')).toBe('right');
    expect(deriveFacing({ x: 0, y: 0 }, { x: 1, y: 5 }, 'left')).toBe('up');
    expect(deriveFacing({ x: 2, y: 2 }, { x: 2, y: 2 }, 'left')).toBe('left');
  });

  it('does not report idle while position changed', () => {
    expect(resolveLocomotionAction({ x: 0, y: 0 }, { x: 0, y: -1 })).toBe('move');
    expect(resolveLocomotionAction({ x: 3, y: 4 }, { x: 3, y: 4 })).toBe('idle');
  });
});
