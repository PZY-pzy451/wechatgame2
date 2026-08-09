import { describe, expect, it } from 'vitest';

import { resolveFrame } from '../../assets/scripts/presentation/art/AnimationFrameResolver';

describe('animation frame resolver', () => {
  it('loops movement from deterministic simulation time', () => {
    expect(resolveFrame({ fps: 10, loop: true, frames: ['a', 'b'] }, 0, 0.25)).toBe('a');
    expect(resolveFrame({ fps: 10, loop: true, frames: ['a', 'b'] }, 0, 0.35)).toBe('b');
  });

  it('clamps non-looping actions to the final contact or defeat frame', () => {
    expect(resolveFrame({ fps: 10, loop: false, frames: ['a', 'b'] }, 0, 1)).toBe('b');
    expect(resolveFrame({ fps: 10, loop: false, frames: ['a', 'b'] }, 2, 1)).toBe('a');
  });
});
