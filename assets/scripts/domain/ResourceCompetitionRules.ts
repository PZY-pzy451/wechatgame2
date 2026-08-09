export interface ResourceClaim {
  readonly id: string;
  readonly requested: number;
  readonly remainingCapacity: number;
}

export function allocateContestedResource(
  available: number,
  claims: readonly ResourceClaim[],
): Readonly<Record<string, number>> {
  assertFiniteNonNegative(available, 'available');
  const sorted = [...claims].sort((left, right) => left.id.localeCompare(right.id));
  const ids = new Set<string>();
  const demands = sorted.map((claim) => {
    if (claim.id.length === 0 || ids.has(claim.id)) {
      throw new Error(`resource claim ids must be unique and non-empty; received ${claim.id}`);
    }
    ids.add(claim.id);
    assertFiniteNonNegative(claim.requested, `${claim.id}.requested`);
    assertFiniteNonNegative(claim.remainingCapacity, `${claim.id}.remainingCapacity`);
    return { id: claim.id, demand: Math.min(claim.requested, claim.remainingCapacity) };
  });
  const totalDemand = demands.reduce((sum, claim) => sum + claim.demand, 0);
  const allocationScale = totalDemand > available && totalDemand > 0 ? available / totalDemand : 1;

  return Object.fromEntries(
    demands.map((claim) => [claim.id, claim.demand * allocationScale]),
  );
}

function assertFiniteNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be a finite non-negative number; received ${value}`);
  }
}
