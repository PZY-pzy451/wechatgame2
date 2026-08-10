import { describe, expect, it } from 'vitest';

import {
  createThreatArrowTriangle,
  createThreatWarningBeacons,
  threatSilhouetteStyle,
} from '../../assets/scripts/presentation/ThreatWarningLayout';

describe('threat warning layout', () => {
  it('places each warning on its incoming safe edge and points it toward the battlefield', () => {
    expect(createThreatWarningBeacons(['north', 'east', 'south', 'west'], 0, false)).toEqual([
      { direction: 'north', x: 300, y: 306, inwardX: 0, inwardY: -1, pulseScale: 1 },
      { direction: 'east', x: 598, y: 0, inwardX: -1, inwardY: 0, pulseScale: 1 },
      { direction: 'south', x: -300, y: -306, inwardX: 0, inwardY: 1, pulseScale: 1 },
      { direction: 'west', x: -598, y: 0, inwardX: 1, inwardY: 0, pulseScale: 1 },
    ]);
  });

  it('pulses without moving the target and becomes static in reduced-motion mode', () => {
    const animated = createThreatWarningBeacons(['north'], Math.PI / 16, false)[0];
    const reduced = createThreatWarningBeacons(['north'], Math.PI / 16, true)[0];

    expect(animated).toMatchObject({ x: 300, y: 306, inwardX: 0, inwardY: -1 });
    expect(animated.pulseScale).toBeCloseTo(1.12);
    expect(reduced.pulseScale).toBe(1);
  });

  it('builds an inward arrow and distinct readable special-monster silhouettes', () => {
    const north = createThreatWarningBeacons(['north'], 0, false)[0];

    expect(createThreatArrowTriangle(north)).toEqual([
      { x: 300, y: 266 },
      { x: 282, y: 310 },
      { x: 318, y: 310 },
    ]);
    expect(threatSilhouetteStyle('melee')).toEqual({ shape: 'horned', scale: 1 });
    expect(threatSilhouetteStyle('ranged')).toEqual({ shape: 'nozzle', scale: 1 });
    expect(threatSilhouetteStyle('siege')).toEqual({ shape: 'slab', scale: 1.25 });
    expect(threatSilhouetteStyle('boss')).toEqual({ shape: 'crown', scale: 1.55 });
  });
});
