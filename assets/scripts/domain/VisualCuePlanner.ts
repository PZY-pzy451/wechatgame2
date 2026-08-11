import type { ResourceType } from './ResourceRules';
import type { VisualEventPoint } from './VisualEventTypes';
import type { LocalMatchEvent } from '../simulation/LocalMatchSimulation';

export type VisualCueKind =
  | 'collect-token'
  | 'deposit-token'
  | 'build-token'
  | 'drop-burst'
  | 'build-complete'
  | 'form-transform';

export interface VisualCue {
  readonly key: string;
  readonly kind: VisualCueKind;
  readonly resourceType?: ResourceType;
  readonly amount: number;
  readonly from: VisualEventPoint;
  readonly to: VisualEventPoint;
  readonly startedAt: number;
  readonly duration: number;
  readonly eventSerials: readonly number[];
}

interface MutableVisualCue {
  key: string;
  kind: VisualCueKind;
  resourceType?: ResourceType;
  amount: number;
  from: VisualEventPoint;
  to: VisualEventPoint;
  startedAt: number;
  duration: number;
  eventSerials: number[];
}

const DURATION: Readonly<Record<VisualCueKind, number>> = {
  'collect-token': 0.28,
  'deposit-token': 0.38,
  'build-token': 0.32,
  'drop-burst': 0.42,
  'build-complete': 0.65,
  'form-transform': 0.78,
};

export function planVisualCues(
  events: readonly LocalMatchEvent[],
  afterSerial: number,
): VisualCue[] {
  const cues: MutableVisualCue[] = [];
  const latestByTransfer = new Map<string, MutableVisualCue>();
  const freshEvents = events
    .filter((event) => event.serial > afterSerial)
    .sort((left, right) => left.serial - right.serial);

  for (const event of freshEvents) {
    const kind = cueKind(event);
    if (
      kind === null
      || event.sourcePosition === undefined
      || event.targetPosition === undefined
    ) continue;

    const isResourceCue = kind !== 'build-complete' && kind !== 'form-transform';
    if (
      isResourceCue
      && (
        event.resourceType === undefined
        || event.sourceId === undefined
        || event.targetId === undefined
        || (event.value ?? 0) <= 0
      )
    ) continue;

    const transferKey = isResourceCue
      ? `${kind}/${event.resourceType}/${event.sourceId}/${event.targetId}`
      : `${kind}/${event.serial}`;
    const previous = latestByTransfer.get(transferKey);
    if (previous !== undefined && event.atSeconds - previous.startedAt <= 0.1 + 1e-9) {
      previous.amount += event.value ?? 0;
      previous.to = event.targetPosition;
      previous.eventSerials.push(event.serial);
      continue;
    }

    const cue: MutableVisualCue = {
      key: `${kind}-${event.serial}`,
      kind,
      resourceType: event.resourceType,
      amount: event.value ?? 1,
      from: event.sourcePosition,
      to: event.targetPosition,
      startedAt: event.atSeconds,
      duration: DURATION[kind],
      eventSerials: [event.serial],
    };
    cues.push(cue);
    latestByTransfer.set(transferKey, cue);
  }

  return cues;
}

function cueKind(event: LocalMatchEvent): VisualCueKind | null {
  switch (event.code) {
    case 'COLLECT': return 'collect-token';
    case 'DEPOSIT': return 'deposit-token';
    case 'BUILD_FUNDED': return 'build-token';
    case 'RESOURCE_DROPPED': return 'drop-burst';
    case 'BUILD_COMPLETE': return 'build-complete';
    case 'FORM_STAGE_UP': return 'form-transform';
    default: return null;
  }
}
