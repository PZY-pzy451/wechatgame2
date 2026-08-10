export type Facing = 'down' | 'left' | 'right' | 'up';

export type ActorAction =
  | 'idle'
  | 'move'
  | 'attack'
  | 'hurt'
  | 'defeat'
  | 'respawn'
  | 'dissolve'
  | 'skill'
  | 'retreatCharge'
  | 'retreat'
  | 'quake';

export interface PresentationPoint {
  readonly x: number;
  readonly y: number;
}

export function deriveFacing(
  previous: PresentationPoint,
  current: PresentationPoint,
  fallback: Facing,
): Facing {
  const dx = current.x - previous.x;
  const dy = current.y - previous.y;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'up' : 'down';
}

export function resolveLocomotionAction(
  previous: PresentationPoint,
  current: PresentationPoint,
): ActorAction {
  return Math.hypot(current.x - previous.x, current.y - previous.y) >= 0.001
    ? 'move'
    : 'idle';
}
