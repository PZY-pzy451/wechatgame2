import { describe, expect, it } from 'vitest';

import { allocateContestedResource } from '../../assets/scripts/domain/ResourceCompetitionRules';

describe('ResourceCompetitionRules', () => {
  it('splits a depleted node proportionally instead of favoring object iteration order', () => {
    const forward = allocateContestedResource(10, [
      { id: 'blue', requested: 10, remainingCapacity: 100 },
      { id: 'red', requested: 10, remainingCapacity: 100 },
    ]);
    const reversed = allocateContestedResource(10, [
      { id: 'red', requested: 10, remainingCapacity: 100 },
      { id: 'blue', requested: 10, remainingCapacity: 100 },
    ]);

    expect(forward).toEqual({ blue: 5, red: 5 });
    expect(reversed).toEqual({ blue: 5, red: 5 });
  });

  it('respects both gather request and remaining carrying capacity', () => {
    expect(allocateContestedResource(20, [
      { id: 'blue', requested: 12, remainingCapacity: 3 },
      { id: 'red', requested: 8, remainingCapacity: 100 },
    ])).toEqual({ blue: 3, red: 8 });
  });

  it('rejects duplicate contenders because allocations are keyed by stable team id', () => {
    expect(() => allocateContestedResource(10, [
      { id: 'blue', requested: 5, remainingCapacity: 5 },
      { id: 'blue', requested: 5, remainingCapacity: 5 },
    ])).toThrow(Error);
  });
});
