import type { BotPersonality } from '../ai/BotBrain';
import { MatchPhase } from '../battle/MatchPhase';
import type { GrowthChoice, GrowthLevels, GrowthRoute } from './GrowthRules';

export type BotGrowthReason =
  | 'personality-economy'
  | 'personality-raider'
  | 'answer-siege'
  | 'answer-boss'
  | 'continue-main';

export interface BotGrowthPlannerInput {
  readonly personality: BotPersonality;
  readonly nextThreatLevel: number | null;
  readonly levels: GrowthLevels;
  readonly mainRoute: GrowthRoute | null;
  readonly choices: readonly GrowthChoice[];
}

export interface BotGrowthDecision {
  readonly route: GrowthRoute;
  readonly score: number;
  readonly reasons: readonly BotGrowthReason[];
}

export interface BotSkillPlannerInput {
  readonly phase: MatchPhase;
  readonly skillReady: boolean;
  readonly isBusy: boolean;
  readonly effectiveTargetCount: number;
  readonly canRestoreSelf: boolean;
  readonly canRepairCore: boolean;
}

export interface BotRetreatPlannerInput {
  readonly phase: MatchPhase;
  readonly healthRatio: number;
  readonly carryRatio: number;
  readonly distanceToHome: number;
  readonly secondsUntilAssault: number;
  readonly retreatReady: boolean;
  readonly isBusy: boolean;
}

const PERSONALITY_SCORES: Readonly<Record<BotPersonality, Readonly<Record<GrowthRoute, number>>>> = {
  economy: { equipment: 8, body: 12, army: 20, economy: 60, territory: 40 },
  raider: { equipment: 55, body: 30, army: 50, economy: 8, territory: 15 },
};

const ROUTE_ORDER: readonly GrowthRoute[] = ['equipment', 'body', 'army', 'economy', 'territory'];

export function chooseBotGrowthRoute(input: BotGrowthPlannerInput): BotGrowthDecision | null {
  const threat = input.nextThreatLevel ?? 7;
  const decisions = input.choices.map((choice): BotGrowthDecision => {
    const reasons: BotGrowthReason[] = [];
    let score = PERSONALITY_SCORES[input.personality][choice.route];
    const personalityRoute = input.personality === 'economy'
      ? choice.route === 'economy'
      : choice.route === 'equipment' || choice.route === 'army';
    if (personalityRoute) reasons.push(
      input.personality === 'economy' ? 'personality-economy' : 'personality-raider',
    );

    if (input.mainRoute === choice.route && threat < 7) {
      score += 18;
      reasons.push('continue-main');
    }
    if (threat >= 5 && (choice.route === 'territory' || choice.route === 'army')) {
      score += choice.route === 'territory' ? 28 : 18;
      reasons.push('answer-siege');
    }
    if (threat >= 7 && (choice.route === 'territory' || choice.route === 'body')) {
      score += choice.route === 'territory' ? 30 : 18;
      reasons.push('answer-boss');
    }

    // Repeatedly stacking an already-developed side route is less urgent than closing a visible gap.
    score -= input.levels[choice.route] * 4;
    return { route: choice.route, score, reasons };
  });

  return decisions.sort(
    (left, right) => right.score - left.score || ROUTE_ORDER.indexOf(left.route) - ROUTE_ORDER.indexOf(right.route),
  )[0] ?? null;
}

export function shouldBotActivateSkill(input: BotSkillPlannerInput): boolean {
  if (!input.skillReady || input.isBusy) return false;
  if (input.phase === MatchPhase.GrowthChoice || input.phase === MatchPhase.Finished) return false;
  return input.effectiveTargetCount > 0 || input.canRestoreSelf || input.canRepairCore;
}

export function shouldBotRetreat(input: BotRetreatPlannerInput): boolean {
  if (!input.retreatReady || input.isBusy || input.distanceToHome < 180) return false;
  if (input.phase !== MatchPhase.Gather && input.phase !== MatchPhase.Warning) return false;
  const lowHealthExpedition = input.healthRatio <= 0.35;
  const loadedBeforeWave = input.carryRatio >= 0.9
    || input.carryRatio >= 0.75 && input.secondsUntilAssault <= 12;
  return lowHealthExpedition || loadedBeforeWave;
}
