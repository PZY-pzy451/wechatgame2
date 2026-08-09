import type { InteractableCandidate } from '../domain/AutoInteractionRules';
import type { ResourceType } from '../domain/ResourceRules';

export interface ResourceNodeState {
  readonly id: string;
  readonly resource: ResourceType;
  readonly rarity: 'normal' | 'rare';
  readonly remaining: number;
}

export function createResourceCandidate(
  node: ResourceNodeState,
  distance: number,
  inRange: boolean,
): InteractableCandidate {
  return {
    id: node.id,
    kind: node.rarity === 'rare' ? 'rareResource' : 'normalResource',
    distance,
    inRange,
    enabled: node.remaining > 0,
  };
}

