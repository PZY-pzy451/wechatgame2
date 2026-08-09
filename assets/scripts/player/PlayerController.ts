import type { Vec2 } from '../domain/CombatRules';

export function integrateMovement(
  position: Vec2,
  input: Vec2,
  speed: number,
  deltaSeconds: number,
): Vec2 {
  if (!Number.isFinite(speed) || speed < 0 || !Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
    throw new RangeError('speed and deltaSeconds must be finite non-negative numbers');
  }

  const magnitude = Math.hypot(input.x, input.y);
  if (magnitude === 0) {
    return { ...position };
  }
  const scale = Math.min(1, magnitude) / magnitude;
  return {
    x: position.x + input.x * scale * speed * deltaSeconds,
    y: position.y + input.y * scale * speed * deltaSeconds,
  };
}

