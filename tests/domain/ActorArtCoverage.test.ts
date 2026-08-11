import { describe, expect, it } from 'vitest';

import { resolveActorArtMode, sortedStringSet } from '../../assets/scripts/presentation/art/ActorArtCoverage';

describe('actor art coverage', () => {
  it('does not report full art when a visible actor uses an animation fallback', () => {
    expect(resolveActorArtMode(4, 4, 1, 0)).toBe('partial');
    expect(resolveActorArtMode(4, 3, 0, 0)).toBe('partial');
    expect(resolveActorArtMode(4, 4, 0, 2)).toBe('hybrid');
    expect(resolveActorArtMode(4, 4, 0, 0)).toBe('full');
    expect(resolveActorArtMode(4, 0, 0, 0)).toBe('graybox');
  });

  it('serializes fallback keys without relying on Set spread behavior', () => {
    expect(sortedStringSet(new Set(['z/action/right', 'a/move/up']))).toEqual([
      'a/move/up',
      'z/action/right',
    ]);
  });
});
