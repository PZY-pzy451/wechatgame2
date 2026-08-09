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
  readonly damageMultiplier: number;
  readonly attackRangeMultiplier: number;
  readonly heroScale: number;
  readonly armyCap: number;
  readonly gatherMultiplier: number;
  readonly carryCapacity: number;
  readonly territoryRadius: number;
  readonly buildSlots: number;
  readonly weaponTier: number;
  readonly resourceCartTier: number;
  readonly baseTier: number;
  readonly lastVisualDelta: GrowthVisualDelta | null;
}

const ROUTES: readonly GrowthRoute[] = ['equipment', 'body', 'army', 'economy', 'territory'];
const MAX_LEVEL = 5;
const BODY_SCALES = [1, 1.08, 1.16, 1.25, 1.38, 1.55] as const;
const SQUAD_VISUAL_COUNTS = [2, 6, 6, 12, 12, 20] as const;

export function createGrowthState(): GrowthState {
  return {
    levels: { equipment: 0, body: 0, army: 0, economy: 0, territory: 0 },
    damageMultiplier: 1,
    attackRangeMultiplier: 1,
    heroScale: 1,
    armyCap: 2,
    gatherMultiplier: 1,
    carryCapacity: 100,
    territoryRadius: 180,
    buildSlots: 2,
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
        weaponTier: level >= 5 ? 4 : level >= 3 ? 3 : 2,
      };
    case 'body':
      return { route, level, heroScale: BODY_SCALES[level] };
    case 'army':
      return { route, level, squadVisualCount: SQUAD_VISUAL_COUNTS[level] };
    case 'economy':
      return { route, level, resourceCartTier: level >= 5 ? 2 : level >= 3 ? 1 : state.resourceCartTier };
    case 'territory': {
      const radiusMultiplier = level === 1 ? 1.08 : level === 3 ? 1.15 : level === 5 ? 1.25 : 1;
      const slotAdd = level === 3 ? 1 : level === 5 ? 2 : 0;
      return {
        route,
        level,
        territoryRadius: state.territoryRadius * radiusMultiplier,
        buildSlots: state.buildSlots + slotAdd,
        baseTier: level >= 5 ? 3 : level >= 3 ? 2 : state.baseTier,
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

export function rollUpgradeChoices(seed: number, state: GrowthState): GrowthChoice[] {
  const random = seededRandom(seed);
  const eligible = ROUTES.filter((route) => state.levels[route] < MAX_LEVEL);
  for (let index = eligible.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [eligible[index], eligible[other]] = [eligible[other], eligible[index]];
  }
  return eligible.slice(0, 3).map((route) => createChoice(route, state));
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
    lastVisualDelta: visualDelta,
  };

  switch (choice.route) {
    case 'equipment': {
      const damageStep = [1, 1.12, 1.12, 1.18, 1.18, 1.25][level];
      return {
        ...next,
        damageMultiplier: state.damageMultiplier * damageStep,
        attackRangeMultiplier: level === 3 ? state.attackRangeMultiplier * 1.08 : state.attackRangeMultiplier,
        weaponTier: visualDelta.weaponTier ?? state.weaponTier,
      };
    }
    case 'body':
      return {
        ...next,
        heroScale: BODY_SCALES[level],
        attackRangeMultiplier: level === 5 ? state.attackRangeMultiplier * 1.15 : state.attackRangeMultiplier,
      };
    case 'army': {
      const armyCapAdd = [0, 2, 2, 5, 5, 10][level];
      return { ...next, armyCap: state.armyCap + armyCapAdd };
    }
    case 'economy':
      return {
        ...next,
        gatherMultiplier:
          level === 1
            ? state.gatherMultiplier * 1.15
            : level === 4
              ? state.gatherMultiplier * 1.15
              : level === 5
                ? state.gatherMultiplier * 1.35
                : state.gatherMultiplier,
        carryCapacity:
          level === 2
            ? state.carryCapacity * 1.25
            : level === 3
              ? state.carryCapacity * 1.2
              : state.carryCapacity,
        resourceCartTier: visualDelta.resourceCartTier ?? state.resourceCartTier,
      };
    case 'territory':
      return {
        ...next,
        territoryRadius: visualDelta.territoryRadius ?? state.territoryRadius,
        buildSlots: visualDelta.buildSlots ?? state.buildSlots,
        baseTier: visualDelta.baseTier ?? state.baseTier,
      };
  }
}

