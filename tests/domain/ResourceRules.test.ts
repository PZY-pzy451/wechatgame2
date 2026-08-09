import { describe, expect, it } from 'vitest';

import {
  collectResource,
  depositResource,
  dropOnDefeat,
  type CarriedInventory,
  type StoredInventory,
} from '../../assets/scripts/domain/ResourceRules';

const carried = (material = 0, soul = 0, capacity = 100): CarriedInventory => ({
  material,
  soul,
  capacity,
});

const stored = (material = 0, soul = 0): StoredInventory => ({ material, soul });

describe('collectResource', () => {
  it('collects the full tick while total capacity remains', () => {
    expect(collectResource(carried(20, 10), 'material', 8)).toEqual({
      inventory: carried(28, 10),
      collected: 8,
    });
  });

  it('partially collects when the shared backpack reaches capacity', () => {
    expect(collectResource(carried(70, 25), 'soul', 12)).toEqual({
      inventory: carried(70, 30),
      collected: 5,
    });
  });

  it('does not mutate the input inventory', () => {
    const input = carried(96, 0);
    collectResource(input, 'material', 10);
    expect(input).toEqual(carried(96, 0));
  });
});

describe('depositResource', () => {
  it('moves only the requested batch into safe storage', () => {
    expect(depositResource(carried(18, 7), stored(20, 3), 'material', 6)).toEqual({
      carried: carried(12, 7),
      stored: stored(26, 3),
      deposited: 6,
    });
  });

  it('caps a deposit batch at the amount actually carried', () => {
    expect(depositResource(carried(4, 7), stored(), 'material', 20)).toEqual({
      carried: carried(0, 7),
      stored: stored(4, 0),
      deposited: 4,
    });
  });
});

describe('dropOnDefeat', () => {
  it('drops 35 percent per resource, floors each drop, and secures the remainder', () => {
    expect(dropOnDefeat(carried(11, 7))).toEqual({
      carried: carried(0, 0),
      dropped: stored(3, 2),
      recovered: stored(8, 5),
    });
  });

  it('rejects negative or non-finite transfer amounts', () => {
    expect(() => collectResource(carried(), 'material', -1)).toThrow(RangeError);
    expect(() => depositResource(carried(), stored(), 'soul', Number.NaN)).toThrow(RangeError);
  });
});

