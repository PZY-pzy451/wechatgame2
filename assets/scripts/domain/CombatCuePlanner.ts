import type { MonsterArchetype, MonsterTargetKind } from '../ai/MonsterBrain';
import type { ActorAction } from './PresentationState';

export interface CombatCuePoint {
  readonly x: number;
  readonly y: number;
}

export type CombatCueShape = 'slash' | 'arc' | 'ram' | 'chevron' | 'crown' | 'quake';
export type CombatCuePhase = 'anticipation' | 'travel' | 'impact';

export interface MonsterCombatCueInput {
  readonly archetype: MonsterArchetype;
  readonly actionState: ActorAction;
  readonly elapsedSeconds: number;
  readonly source: CombatCuePoint;
  readonly target: CombatCuePoint;
  readonly targetKind: MonsterTargetKind;
  readonly reducedMotion: boolean;
  readonly lowQuality: boolean;
}

export interface MonsterCombatCuePlan {
  readonly shape: CombatCueShape;
  readonly phase: CombatCuePhase;
  readonly source: CombatCuePoint;
  readonly target: CombatCuePoint;
  readonly control: CombatCuePoint;
  readonly lineWidth: number;
  readonly impactRadius: number;
  readonly ringCount: 1 | 2;
  readonly targetEmphasis: 'core-diamond' | 'target-ring';
  readonly animated: boolean;
  readonly progress: number;
}

const SHAPE_BY_ARCHETYPE: Readonly<Record<MonsterArchetype, Exclude<CombatCueShape, 'quake'>>> = {
  melee: 'slash',
  ranged: 'arc',
  siege: 'ram',
  elite: 'chevron',
  boss: 'crown',
};

const LINE_WIDTH_BY_ARCHETYPE: Readonly<Record<MonsterArchetype, number>> = {
  melee: 4,
  ranged: 3,
  siege: 8,
  elite: 6,
  boss: 9,
};

export function planMonsterCombatCue(
  input: MonsterCombatCueInput,
): MonsterCombatCuePlan | null {
  if (input.actionState !== 'attack' && input.actionState !== 'quake') return null;
  if (!Number.isFinite(input.elapsedSeconds) || input.elapsedSeconds < 0) return null;

  const quake = input.actionState === 'quake';
  const duration = quake
    ? 1.2
    : input.archetype === 'siege' || input.archetype === 'elite' || input.archetype === 'boss'
      ? 0.8
      : 0.6;
  if (input.elapsedSeconds >= duration) return null;
  const progress = input.reducedMotion
    ? 1
    : Math.max(0, Math.min(1, input.elapsedSeconds / duration));
  const phase: CombatCuePhase = progress < 0.32
    ? 'anticipation'
    : progress < 0.78
      ? 'travel'
      : 'impact';
  const midpoint = {
    x: (input.source.x + input.target.x) / 2,
    y: (input.source.y + input.target.y) / 2,
  };
  const dx = input.target.x - input.source.x;
  const dy = input.target.y - input.source.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const arcHeight = Math.min(62, 18 + length * 0.18);
  const control = {
    x: midpoint.x - (dy / length) * arcHeight,
    y: midpoint.y + (dx / length) * arcHeight,
  };

  return {
    shape: quake ? 'quake' : SHAPE_BY_ARCHETYPE[input.archetype],
    phase,
    source: input.source,
    target: input.target,
    control,
    lineWidth: LINE_WIDTH_BY_ARCHETYPE[input.archetype],
    impactRadius: quake ? 52 : input.archetype === 'boss' ? 42 : input.archetype === 'siege' ? 34 : 24,
    ringCount: quake ? 2 : 1,
    targetEmphasis: input.targetKind === 'core' ? 'core-diamond' : 'target-ring',
    animated: !input.reducedMotion && !input.lowQuality,
    progress,
  };
}
