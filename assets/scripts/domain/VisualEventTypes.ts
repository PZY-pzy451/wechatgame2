import type { ResourceType } from './ResourceRules';

export interface VisualEventPoint {
  readonly x: number;
  readonly y: number;
}

export interface ResourceEventPayload {
  readonly resourceType: ResourceType;
  readonly amount: number;
  readonly sourceId: string;
  readonly targetId: string;
  readonly sourcePosition: VisualEventPoint;
  readonly targetPosition: VisualEventPoint;
}

export type ResourceEventFields = Omit<ResourceEventPayload, 'amount'> & {
  readonly value: number;
};
