import {
  selectActiveInteraction,
  type InteractableCandidate,
} from '../domain/AutoInteractionRules';

export type { InteractableCandidate, InteractableKind } from '../domain/AutoInteractionRules';

export class AutoInteractSensor {
  private active: InteractableCandidate | null = null;

  public setCandidates(candidates: readonly InteractableCandidate[]): void {
    this.active = selectActiveInteraction(candidates);
  }

  public getActive(): InteractableCandidate | null {
    return this.active;
  }
}

