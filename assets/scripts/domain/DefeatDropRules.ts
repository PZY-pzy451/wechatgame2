export type DefeatDropPhase = 'priority' | 'open' | 'expired';

export interface DefeatDropLifecycle<TTeamId extends string = string> {
  readonly droppedByTeamId: TTeamId | null;
  readonly pickupPriorityTeamId: TTeamId | null;
  readonly pickupPriorityUntil: number;
  readonly expiresAt: number | null;
}

const PICKUP_PRIORITY_SECONDS = 1.5;
const DROP_LIFETIME_SECONDS = 12;

export function createDefeatDropLifecycle<TTeamId extends string>(
  now: number,
  droppedByTeamId: TTeamId,
  pickupPriorityTeamId: TTeamId | null,
): DefeatDropLifecycle<TTeamId> {
  return {
    droppedByTeamId,
    pickupPriorityTeamId,
    pickupPriorityUntil: pickupPriorityTeamId === null ? now : now + PICKUP_PRIORITY_SECONDS,
    expiresAt: now + DROP_LIFETIME_SECONDS,
  };
}

export function defeatDropPhase<TTeamId extends string>(
  lifecycle: DefeatDropLifecycle<TTeamId>,
  now: number,
): DefeatDropPhase {
  if (lifecycle.expiresAt !== null && now >= lifecycle.expiresAt) return 'expired';
  if (lifecycle.pickupPriorityTeamId !== null && now < lifecycle.pickupPriorityUntil) {
    return 'priority';
  }
  return 'open';
}

export function canCollectDefeatDrop<TTeamId extends string>(
  lifecycle: DefeatDropLifecycle<TTeamId>,
  teamId: TTeamId,
  now: number,
): boolean {
  const phase = defeatDropPhase(lifecycle, now);
  if (phase === 'expired') return false;
  return phase === 'open' || lifecycle.pickupPriorityTeamId === teamId;
}

export function defeatDropTimeRemaining<TTeamId extends string>(
  lifecycle: DefeatDropLifecycle<TTeamId>,
  now: number,
): number {
  return lifecycle.expiresAt === null ? Number.POSITIVE_INFINITY : Math.max(0, lifecycle.expiresAt - now);
}
