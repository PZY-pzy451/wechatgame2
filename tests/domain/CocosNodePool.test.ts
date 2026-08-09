import { describe, expect, it } from 'vitest';

import { CocosNodePool } from '../../assets/scripts/presentation/CocosNodePool';

describe('CocosNodePool', () => {
  it('releases and reuses the peak capacity without creating more items', () => {
    const pool = new CocosNodePool(
      () => ({ active: false, destroyed: false }),
      (item, active) => { item.active = active; },
      (item) => { item.destroyed = true; },
    );

    pool.sync([1, 2, 3, 4, 5], () => undefined);
    expect(pool.createdCount).toBe(5);
    expect(pool.activeCount).toBe(5);
    expect(pool.inactiveCount).toBe(0);

    pool.sync([1, 2], () => undefined);
    expect(pool.activeCount).toBe(2);
    expect(pool.inactiveCount).toBe(3);

    pool.sync([1, 2, 3, 4, 5], () => undefined);
    expect(pool.createdCount).toBe(5);
    expect(pool.activeCount).toBe(5);
    expect(pool.inactiveCount).toBe(0);
  });
});
