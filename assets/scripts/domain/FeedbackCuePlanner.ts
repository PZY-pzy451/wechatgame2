import type { LocalMatchEvent, TeamId } from '../simulation/LocalMatchSimulation';

export type FeedbackCueId =
  | 'collect'
  | 'deposit'
  | 'build-complete'
  | 'skill'
  | 'retreat'
  | 'warning'
  | 'wave'
  | 'growth'
  | 'defeat'
  | 'drop'
  | 'core-damaged'
  | 'core-destroyed'
  | 'center-claimed'
  | 'final-pressure'
  | 'victory'
  | 'loss';

export type HapticKind = 'light' | 'medium' | 'heavy';

export interface FeedbackCue {
  readonly eventSerial: number;
  readonly atSeconds: number;
  readonly id: FeedbackCueId;
  readonly priority: 1 | 2 | 3 | 4;
  readonly volume: number;
  readonly haptic: HapticKind | null;
}

export function planFeedbackCues(
  events: readonly LocalMatchEvent[],
  afterSerial: number,
  localTeamId: TeamId,
): FeedbackCue[] {
  return events
    .filter((event) => event.serial > afterSerial)
    .sort((left, right) => left.serial - right.serial)
    .flatMap((event) => {
      const specification = feedbackSpecification(event, localTeamId);
      return specification === null ? [] : [{
        eventSerial: event.serial,
        atSeconds: event.atSeconds,
        ...specification,
      }];
    });
}

function feedbackSpecification(
  event: LocalMatchEvent,
  localTeamId: TeamId,
): Omit<FeedbackCue, 'eventSerial' | 'atSeconds'> | null {
  const isLocal = event.teamId === undefined || event.teamId === localTeamId;
  switch (event.code) {
    case 'COLLECT': return isLocal ? cue('collect', 1, 0.34, null) : null;
    case 'DEPOSIT': return isLocal ? cue('deposit', 2, 0.48, 'light') : null;
    case 'BUILD_COMPLETE': return isLocal ? cue('build-complete', 3, 0.7, 'medium') : null;
    case 'ACTIVE_SKILL': return isLocal ? cue('skill', 3, 0.78, 'medium') : null;
    case 'RETREAT_STARTED': return isLocal ? cue('retreat', 2, 0.52, 'light') : null;
    case 'WAVE_WARNING': return cue('warning', 4, 0.82, 'medium');
    case 'WAVE_SPAWN': return cue('wave', 4, 0.88, 'heavy');
    case 'GROWTH_APPLIED': return isLocal ? cue('growth', 3, 0.72, 'medium') : null;
    case 'FORM_STAGE_UP': return isLocal ? cue('growth', 4, 0.82, 'heavy') : null;
    case 'PLAYER_DEFEATED': return isLocal ? cue('defeat', 3, 0.8, 'heavy') : null;
    case 'RESOURCE_DROPPED': return cue('drop', 2, 0.5, 'light');
    case 'CORE_DAMAGED': return isLocal ? cue('core-damaged', 3, 0.78, 'medium') : null;
    case 'CORE_DESTROYED': return cue('core-destroyed', 4, 0.95, 'heavy');
    case 'CENTER_CLAIMED': return cue('center-claimed', 3, 0.72, 'medium');
    case 'FINAL_PRESSURE': return cue('final-pressure', 4, 0.92, 'heavy');
    case 'MATCH_FINISHED': return event.teamId === localTeamId
      ? cue('victory', 4, 0.92, 'heavy')
      : cue('loss', 4, 0.86, 'heavy');
    default: return null;
  }
}

function cue(
  id: FeedbackCueId,
  priority: FeedbackCue['priority'],
  volume: number,
  haptic: HapticKind | null,
): Omit<FeedbackCue, 'eventSerial' | 'atSeconds'> {
  return { id, priority, volume, haptic };
}
