import type { BotAction } from '../ai/BotBrain';
import type { ActorAction, PresentationPoint } from './PresentationState';

export type BotSteeringIntent = BotAction | 'defend';

export interface BotSteeringInput {
  readonly position: PresentationPoint;
  readonly target: PresentationPoint;
  readonly previousInput: PresentationPoint;
  readonly arrivalRadius: number;
  readonly slowdownRadius: number;
  readonly deltaSeconds: number;
}

const MAX_INPUT_ACCELERATION = 5.5;

function assertPoint(name: string, point: PresentationPoint): void {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new RangeError(`${name} must contain finite coordinates`);
  }
}

function moveToward(current: number, target: number, maximumDelta: number): number {
  if (Math.abs(target - current) <= maximumDelta) return target;
  return current + Math.sign(target - current) * maximumDelta;
}

export function botArrivalRadius(
  intent: BotSteeringIntent | null,
  targetId: string | null = null,
): number {
  if (intent === 'collect') return 30;
  if (intent === 'raid') return targetId === 'center-objective' ? 46 : 76;
  if (intent === 'returnHome' || intent === 'defendBase' || intent === 'defend') return 52;
  return 36;
}

export function shouldLockCombatFacing(
  action: ActorAction,
  elapsedSeconds: number,
  actionStateUntil: number,
): boolean {
  return elapsedSeconds < actionStateUntil
    && (action === 'attack' || action === 'skill' || action === 'hurt');
}

export function planBotSteeringInput(input: BotSteeringInput): PresentationPoint {
  assertPoint('position', input.position);
  assertPoint('target', input.target);
  assertPoint('previousInput', input.previousInput);
  if (!Number.isFinite(input.arrivalRadius) || input.arrivalRadius < 0) {
    throw new RangeError('arrivalRadius must be finite and non-negative');
  }
  if (!Number.isFinite(input.slowdownRadius) || input.slowdownRadius <= input.arrivalRadius) {
    throw new RangeError('slowdownRadius must be finite and greater than arrivalRadius');
  }
  if (!Number.isFinite(input.deltaSeconds) || input.deltaSeconds < 0) {
    throw new RangeError('deltaSeconds must be finite and non-negative');
  }

  const dx = input.target.x - input.position.x;
  const dy = input.target.y - input.position.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= input.arrivalRadius || distance <= 0.0001) return { x: 0, y: 0 };

  const desiredMagnitude = distance >= input.slowdownRadius
    ? 1
    : (distance - input.arrivalRadius) / (input.slowdownRadius - input.arrivalRadius);
  const desired = {
    x: dx / distance * desiredMagnitude,
    y: dy / distance * desiredMagnitude,
  };
  const maximumDelta = MAX_INPUT_ACCELERATION * input.deltaSeconds;
  return {
    x: moveToward(input.previousInput.x, desired.x, maximumDelta),
    y: moveToward(input.previousInput.y, desired.y, maximumDelta),
  };
}
