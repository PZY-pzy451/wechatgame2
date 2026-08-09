import type { CarriedInventory, ResourceType, StoredInventory } from './ResourceRules';

export type BuildPhase = 'empty' | 'funding' | 'building' | 'complete' | 'upgrading';
export type BuildingType = 'tower' | 'barracks' | 'territoryMarker';

export interface BuildSiteState {
  readonly id: string;
  readonly buildingType: BuildingType;
  readonly phase: BuildPhase;
  readonly level: number;
  readonly cost: StoredInventory;
  readonly funded: StoredInventory;
  readonly buildSeconds: number;
  readonly progressSeconds: number;
  readonly effectUnlockCount: number;
}

export interface BuildSiteConfig {
  readonly id: string;
  readonly buildingType: BuildingType;
  readonly cost: StoredInventory;
  readonly buildSeconds: number;
}

export interface BuildDepositResult {
  readonly site: BuildSiteState;
  readonly carried: CarriedInventory;
  readonly transferred: number;
}

export interface BuildFundingState {
  readonly materialFundedRatio: number;
  readonly soulFundedRatio: number;
  readonly nextRequiredResource: ResourceType | null;
}

function assertDuration(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be a finite non-negative number; received ${value}`);
  }
}

function isFullyFunded(site: BuildSiteState): boolean {
  return site.funded.material >= site.cost.material && site.funded.soul >= site.cost.soul;
}

export function getBuildFundingState(site: BuildSiteState): BuildFundingState {
  const materialFundedRatio = fundingRatio(site.funded.material, site.cost.material);
  const soulFundedRatio = fundingRatio(site.funded.soul, site.cost.soul);
  return {
    materialFundedRatio,
    soulFundedRatio,
    nextRequiredResource:
      materialFundedRatio < 1 ? 'material' : soulFundedRatio < 1 ? 'soul' : null,
  };
}

function fundingRatio(funded: number, cost: number): number {
  if (cost <= 0) return 1;
  return Math.min(1, Math.max(0, funded / cost));
}

export function createBuildSite(config: BuildSiteConfig): BuildSiteState {
  assertDuration(config.buildSeconds, 'buildSeconds');
  return {
    ...config,
    phase: 'funding',
    level: 0,
    funded: { material: 0, soul: 0 },
    progressSeconds: 0,
    effectUnlockCount: 0,
  };
}

export function applyDeposit(
  site: BuildSiteState,
  carried: CarriedInventory,
  resource: ResourceType,
  amountPerTick: number,
): BuildDepositResult {
  assertDuration(amountPerTick, 'amountPerTick');
  if (site.phase !== 'funding' && site.phase !== 'upgrading') {
    return { site, carried, transferred: 0 };
  }

  const missing = Math.max(0, site.cost[resource] - site.funded[resource]);
  const transferred = Math.min(amountPerTick, carried[resource], missing);
  const funded: StoredInventory = {
    ...site.funded,
    [resource]: site.funded[resource] + transferred,
  };
  const nextSite: BuildSiteState = {
    ...site,
    funded,
  };

  return {
    site: {
      ...nextSite,
      phase: site.phase === 'funding' && isFullyFunded(nextSite) ? 'building' : site.phase,
    },
    carried: {
      ...carried,
      [resource]: carried[resource] - transferred,
    },
    transferred,
  };
}

export function advanceBuild(site: BuildSiteState, deltaSeconds: number): BuildSiteState {
  assertDuration(deltaSeconds, 'deltaSeconds');
  const isConstructing = site.phase === 'building' || (site.phase === 'upgrading' && isFullyFunded(site));
  if (!isConstructing) {
    return site;
  }

  const progressSeconds = Math.min(site.buildSeconds, site.progressSeconds + deltaSeconds);
  if (progressSeconds < site.buildSeconds) {
    return { ...site, progressSeconds };
  }

  return {
    ...site,
    phase: 'complete',
    level: site.level + 1,
    progressSeconds,
    effectUnlockCount: site.effectUnlockCount + 1,
  };
}

export function beginUpgrade(
  site: BuildSiteState,
  cost: StoredInventory,
  buildSeconds: number,
): BuildSiteState {
  assertDuration(buildSeconds, 'buildSeconds');
  if (site.phase !== 'complete') {
    throw new Error(`only a completed building can upgrade; received ${site.phase}`);
  }

  return {
    ...site,
    phase: 'upgrading',
    cost,
    funded: { material: 0, soul: 0 },
    buildSeconds,
    progressSeconds: 0,
  };
}
