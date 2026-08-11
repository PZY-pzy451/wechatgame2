export type GrowthRoute = 'equipment' | 'body' | 'army' | 'economy' | 'territory';

export interface GrowthLevels {
  readonly equipment: number;
  readonly body: number;
  readonly army: number;
  readonly economy: number;
  readonly territory: number;
}

export interface GrowthVisualDelta {
  readonly route: GrowthRoute;
  readonly level: number;
  readonly weaponTier?: number;
  readonly heroScale?: number;
  readonly squadVisualCount?: number;
  readonly resourceCartTier?: number;
  readonly territoryRadius?: number;
  readonly buildSlots?: number;
  readonly baseTier?: number;
}

export interface GrowthChoice {
  readonly route: GrowthRoute;
  readonly nextLevel: number;
  readonly visualDelta: GrowthVisualDelta;
}

export interface GrowthState {
  readonly levels: GrowthLevels;
  readonly mainRoute: GrowthRoute | null;
  readonly damageMultiplier: number;
  readonly attackRangeMultiplier: number;
  readonly cleaveTargets: number;
  readonly heroScale: number;
  readonly maxHpMultiplier: number;
  readonly damageReduction: number;
  readonly shockwaveRadius: number;
  readonly armyCap: number;
  readonly squadDamagePerSecond: number;
  readonly squadEliteMultiplier: number;
  readonly gatherMultiplier: number;
  readonly carryCapacity: number;
  readonly defeatDropRate: number;
  readonly buildTransferMultiplier: number;
  readonly territoryRadius: number;
  readonly buildSlots: number;
  readonly coreDamageReduction: number;
  readonly coreRepairPerSecond: number;
  readonly weaponTier: number;
  readonly resourceCartTier: number;
  readonly baseTier: number;
  readonly lastVisualDelta: GrowthVisualDelta | null;
}

const ROUTES: readonly GrowthRoute[] = ['equipment', 'body', 'army', 'economy', 'territory'];
const MAX_LEVEL = 3;
const BODY_SCALES = [1, 1.15, 1.32, 1.55] as const;
const SQUAD_VISUAL_COUNTS = [2, 6, 12, 20] as const;
const TERRITORY_RADII = [180, 210, 245, 290] as const;

export function createGrowthState(): GrowthState {
  return {
    levels: { equipment: 0, body: 0, army: 0, economy: 0, territory: 0 },
    mainRoute: null,
    damageMultiplier: 1,
    attackRangeMultiplier: 1,
    cleaveTargets: 1,
    heroScale: 1,
    maxHpMultiplier: 1,
    damageReduction: 0,
    shockwaveRadius: 0,
    armyCap: 2,
    squadDamagePerSecond: 0,
    squadEliteMultiplier: 1,
    gatherMultiplier: 1,
    carryCapacity: 100,
    defeatDropRate: 0.35,
    buildTransferMultiplier: 1,
    territoryRadius: 180,
    buildSlots: 2,
    coreDamageReduction: 0,
    coreRepairPerSecond: 0,
    weaponTier: 1,
    resourceCartTier: 0,
    baseTier: 1,
    lastVisualDelta: null,
  };
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function previewVisualDelta(
  state: GrowthState,
  route: GrowthRoute,
  level: number,
): GrowthVisualDelta {
  switch (route) {
    case 'equipment':
      return {
        route,
        level,
        weaponTier: level + 1,
      };
    case 'body':
      return { route, level, heroScale: BODY_SCALES[level] };
    case 'army':
      return { route, level, squadVisualCount: SQUAD_VISUAL_COUNTS[level] };
    case 'economy':
      return { route, level, resourceCartTier: level >= 2 ? 2 : 1 };
    case 'territory': {
      return {
        route,
        level,
        territoryRadius: TERRITORY_RADII[level],
        buildSlots: level >= 2 ? 3 : 2,
        baseTier: level,
      };
    }
  }
}

function createChoice(route: GrowthRoute, state: GrowthState): GrowthChoice {
  const nextLevel = state.levels[route] + 1;
  return {
    route,
    nextLevel,
    visualDelta: previewVisualDelta(state, route, nextLevel),
  };
}

export function ensureGrowthRouteOffered(
  state: GrowthState,
  choices: readonly GrowthChoice[],
  forcedRoute: GrowthRoute,
): GrowthChoice[] {
  const detached = choices.map((choice) => ({ ...choice }));
  if (state.levels[forcedRoute] >= MAX_LEVEL) return detached;
  if (detached.some((choice) => choice.route === forcedRoute)) return detached;
  const forced = createChoice(forcedRoute, state);
  if (detached.length < 3) return [...detached, forced];
  let index = detached.length - 1;
  while (index > 0 && detached[index].route === state.mainRoute) index -= 1;
  return detached.map((choice, choiceIndex) => choiceIndex === index ? forced : choice);
}

export function rollUpgradeChoices(seed: number, state: GrowthState): GrowthChoice[] {
  const random = seededRandom(seed);
  const eligible = ROUTES.filter((route) => state.levels[route] < MAX_LEVEL);
  const mainRoute = state.mainRoute !== null && eligible.includes(state.mainRoute)
    ? state.mainRoute
    : null;
  const shuffled = eligible.filter((route) => route !== mainRoute);
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  const choices = mainRoute === null ? shuffled.slice(0, 3) : [mainRoute, ...shuffled.slice(0, 2)];
  return choices.map((route) => createChoice(route, state));
}

export function applyGrowthChoice(state: GrowthState, choice: GrowthChoice): GrowthState {
  if (choice.nextLevel !== state.levels[choice.route] + 1 || choice.nextLevel > MAX_LEVEL) {
    throw new Error(`stale or invalid ${choice.route} growth choice for level ${choice.nextLevel}`);
  }

  const level = choice.nextLevel;
  const visualDelta = previewVisualDelta(state, choice.route, level);
  const next: GrowthState = {
    ...state,
    levels: { ...state.levels, [choice.route]: level },
    mainRoute: state.mainRoute ?? choice.route,
    lastVisualDelta: visualDelta,
  };

  switch (choice.route) {
    case 'equipment': {
      return {
        ...next,
        damageMultiplier: [1, 1.18, 1.32, 1.62][level],
        attackRangeMultiplier: level === 3 ? 1.15 : state.attackRangeMultiplier,
        cleaveTargets: level >= 2 ? 2 : 1,
        weaponTier: visualDelta.weaponTier ?? state.weaponTier,
      };
    }
    case 'body':
      return {
        ...next,
        heroScale: BODY_SCALES[level],
        maxHpMultiplier: 1.25,
        damageReduction: level >= 2 ? 0.15 : 0,
        shockwaveRadius: level >= 3 ? 42 : 0,
      };
    case 'army':
      return {
        ...next,
        armyCap: SQUAD_VISUAL_COUNTS[level],
        squadDamagePerSecond: [0, 6, 12, 20][level],
        squadEliteMultiplier: level >= 3 ? 1.35 : 1,
      };
    case 'economy':
      return {
        ...next,
        gatherMultiplier: [1, 1.2, 1.2, 1.6][level],
        carryCapacity: [100, 100, 140, 180][level],
        defeatDropRate: [0.35, 0.35, 0.25, 0.2][level],
        buildTransferMultiplier: [1, 1, 1.15, 1.5][level],
        resourceCartTier: visualDelta.resourceCartTier ?? state.resourceCartTier,
      };
    case 'territory':
      return {
        ...next,
        territoryRadius: visualDelta.territoryRadius ?? state.territoryRadius,
        buildSlots: visualDelta.buildSlots ?? state.buildSlots,
        baseTier: visualDelta.baseTier ?? state.baseTier,
        coreDamageReduction: [0, 0.08, 0.12, 0.18][level],
        coreRepairPerSecond: level >= 3 ? 2 : 0,
      };
  }
}
