import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

describe('Cocos build compatibility', () => {
  it('does not spread Map iterators that Cocos Babel lowers to concat(iterator)', () => {
    const simulationSource = readFileSync(
      new URL('../../assets/scripts/simulation/LocalMatchSimulation.ts', import.meta.url),
      'utf8',
    );

    expect(simulationSource).not.toMatch(/\[\.\.\.[^\]]+\.values\(\)\]/);
  });
});
