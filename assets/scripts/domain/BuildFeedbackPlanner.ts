import type { BuildPhase } from './BuildRules';
import type { FtueCue } from './FtueCuePlanner';

export type BuildBeaconState = 'hidden' | 'secondary' | 'delayed' | 'primary' | 'accepted';
export type ConstructionVisualStage = 'foundation' | 'scaffold' | 'structure' | 'complete';

export interface BuildFeedbackEvent {
  readonly code: string;
  readonly teamId?: string;
  readonly targetId?: string;
  readonly atSeconds: number;
}

export interface BuildFeedbackInput {
  readonly buildingId: string;
  readonly isOwned: boolean;
  readonly isPreferred: boolean;
  readonly isDelayed?: boolean;
  readonly phase: BuildPhase;
  readonly level: number;
  readonly progressRatio: number;
  readonly ftueCue: FtueCue | null;
  readonly events: readonly BuildFeedbackEvent[];
  readonly nowSeconds: number;
}

export interface BuildFeedbackPlan {
  readonly beacon: BuildBeaconState;
  readonly acceptedProgress: number;
  readonly constructionStage: ConstructionVisualStage;
}

const ACCEPTED_SECONDS = 0.42;

export function planBuildFeedback(input: BuildFeedbackInput): BuildFeedbackPlan {
  const constructionStage = constructionVisualStage(input.phase, input.progressRatio);
  if (!input.isOwned || input.phase === 'complete') {
    return { beacon: 'hidden', acceptedProgress: 0, constructionStage };
  }

  if (input.ftueCue?.stage === 'resource' || input.ftueCue?.stage === 'home') {
    return { beacon: 'hidden', acceptedProgress: 0, constructionStage };
  }

  const primary = input.ftueCue?.stage === 'building'
    ? input.ftueCue.targetId === input.buildingId
    : input.isPreferred;
  const acceptedProgress = primary ? findAcceptedProgress(input) : 0;
  return {
    beacon: acceptedProgress > 0
      ? 'accepted'
      : primary
        ? 'primary'
        : input.isDelayed ? 'delayed' : 'secondary',
    acceptedProgress,
    constructionStage,
  };
}

function findAcceptedProgress(input: BuildFeedbackInput): number {
  let latestAt = Number.NEGATIVE_INFINITY;
  for (const event of input.events) {
    if (
      event.code === 'BUILD_PRIORITY_CHANGED'
      && event.teamId === 'blue'
      && event.targetId === input.buildingId
      && event.atSeconds <= input.nowSeconds
    ) {
      latestAt = Math.max(latestAt, event.atSeconds);
    }
  }
  const age = input.nowSeconds - latestAt;
  if (!Number.isFinite(age) || age < 0 || age > ACCEPTED_SECONDS) return 0;
  return Math.max(0, Math.min(1, 1 - age / ACCEPTED_SECONDS));
}

function constructionVisualStage(
  phase: BuildPhase,
  progressRatio: number,
): ConstructionVisualStage {
  if (phase === 'complete') return 'complete';
  if (phase === 'building' || phase === 'upgrading') {
    const progress = Number.isFinite(progressRatio)
      ? Math.max(0, Math.min(1, progressRatio))
      : 0;
    return progress < 0.5 ? 'scaffold' : 'structure';
  }
  return 'foundation';
}
