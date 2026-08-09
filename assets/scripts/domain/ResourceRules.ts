export type ResourceType = 'material' | 'soul';

export interface StoredInventory {
  readonly material: number;
  readonly soul: number;
}

export interface CarriedInventory extends StoredInventory {
  readonly capacity: number;
}

export interface CollectionResult {
  readonly inventory: CarriedInventory;
  readonly collected: number;
}

export interface DepositResult {
  readonly carried: CarriedInventory;
  readonly stored: StoredInventory;
  readonly deposited: number;
}

export interface DefeatDropResult {
  readonly carried: CarriedInventory;
  readonly dropped: StoredInventory;
  readonly recovered: StoredInventory;
}

const RESOURCE_TYPES: readonly ResourceType[] = ['material', 'soul'];

function assertTransferAmount(amount: number): void {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError(`transfer amount must be a finite non-negative number; received ${amount}`);
  }
}

function total(inventory: StoredInventory): number {
  return RESOURCE_TYPES.reduce((sum, resource) => sum + inventory[resource], 0);
}

export function collectResource(
  inventory: CarriedInventory,
  resource: ResourceType,
  requestedAmount: number,
): CollectionResult {
  assertTransferAmount(requestedAmount);
  const remainingCapacity = Math.max(0, inventory.capacity - total(inventory));
  const collected = Math.min(requestedAmount, remainingCapacity);

  return {
    inventory: {
      ...inventory,
      [resource]: inventory[resource] + collected,
    },
    collected,
  };
}

export function depositResource(
  carried: CarriedInventory,
  stored: StoredInventory,
  resource: ResourceType,
  requestedAmount: number,
): DepositResult {
  assertTransferAmount(requestedAmount);
  const deposited = Math.min(requestedAmount, carried[resource]);

  return {
    carried: {
      ...carried,
      [resource]: carried[resource] - deposited,
    },
    stored: {
      ...stored,
      [resource]: stored[resource] + deposited,
    },
    deposited,
  };
}

export function dropOnDefeat(carried: CarriedInventory, dropRate = 0.35): DefeatDropResult {
  if (!Number.isFinite(dropRate) || dropRate < 0 || dropRate > 1) {
    throw new RangeError(`dropRate must be between 0 and 1; received ${dropRate}`);
  }

  const dropped: StoredInventory = {
    material: Math.floor(carried.material * dropRate),
    soul: Math.floor(carried.soul * dropRate),
  };

  return {
    carried: { material: 0, soul: 0, capacity: carried.capacity },
    dropped,
    recovered: {
      material: carried.material - dropped.material,
      soul: carried.soul - dropped.soul,
    },
  };
}

