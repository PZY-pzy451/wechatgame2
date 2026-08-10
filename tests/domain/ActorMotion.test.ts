import { describe, expect, it } from 'vitest';

import { resolveActorMotion } from '../../assets/scripts/presentation/art/ActorMotion';

describe('actor motion curves', () => {
  it('adds body rise and weight shift instead of translating a rigid sprite', () => {
    const early = resolveActorMotion('move', 'right', 0, 0.04, false);
    const contact = resolveActorMotion('move', 'right', 0, 0.11, false);

    expect(early.offsetY).not.toBe(contact.offsetY);
    expect(early.rotationDegrees).not.toBe(contact.rotationDegrees);
    expect(contact.scaleY).not.toBe(1);
  });

  it('separates attack anticipation, contact, and recovery poses', () => {
    const anticipation = resolveActorMotion('attack', 'right', 0, 0.12, false);
    const contact = resolveActorMotion('attack', 'right', 0, 0.26, false);
    const recovery = resolveActorMotion('attack', 'right', 0, 0.55, false);

    expect(anticipation.offsetX).toBeLessThan(0);
    expect(contact.offsetX).toBeGreaterThan(0);
    expect(contact.scaleX).toBeGreaterThan(1);
    expect(Math.abs(recovery.rotationDegrees)).toBeLessThan(Math.abs(contact.rotationDegrees));
  });

  it('makes skill and retreat states readable while reduced motion removes oscillation', () => {
    expect(resolveActorMotion('retreatCharge', 'left', 0, 0.2, false).scaleX).toBeGreaterThan(1);
    expect(resolveActorMotion('retreat', 'left', 0, 0.2, false).rotationDegrees).toBeLessThan(0);
    expect(resolveActorMotion('move', 'right', 0, 0.2, true)).toMatchObject({
      offsetX: 0,
      offsetY: 0,
      rotationDegrees: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
    });
  });
});
