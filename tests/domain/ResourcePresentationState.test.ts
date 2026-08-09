import { describe, expect, it } from 'vitest';

import {
  carryTier,
  depletionTier,
} from '../../assets/scripts/domain/ResourcePresentationState';

describe('resource presentation state', () => {
  it('uses exact depletion silhouette thresholds', () => {
    expect(depletionTier(100, 100)).toBe('full');
    expect(depletionTier(66, 100)).toBe('medium');
    expect(depletionTier(50, 100)).toBe('medium');
    expect(depletionTier(25, 100)).toBe('low');
    expect(depletionTier(20, 100)).toBe('low');
    expect(depletionTier(0, 100)).toBe('empty');
  });

  it('turns carried volume into an empty, half, or full container silhouette', () => {
    expect(carryTier(0, 100)).toBe('empty');
    expect(carryTier(2, 100)).toBe('empty');
    expect(carryTier(49, 100)).toBe('half');
    expect(carryTier(74, 100)).toBe('half');
    expect(carryTier(75, 100)).toBe('full');
    expect(carryTier(80, 100)).toBe('full');
  });
});
