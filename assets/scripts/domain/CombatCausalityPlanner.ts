import type {
  LocalMatchEvent,
  TeamId,
} from '../simulation/LocalMatchSimulation';

export type CombatCausalityTone = 'danger' | 'success' | 'warning';

export interface CombatCausalityPlan {
  readonly eventSerial: number;
  readonly text: string;
  readonly tone: CombatCausalityTone;
}

export interface CombatCausalityPlayer {
  readonly displayName: string;
}

const DISPLAY_SECONDS = 2.4;

export function planCombatCausality(
  events: readonly LocalMatchEvent[],
  localTeamId: TeamId,
  now: number,
  players: Readonly<Partial<Record<TeamId, CombatCausalityPlayer>>>,
): CombatCausalityPlan | null {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (now - event.atSeconds > DISPLAY_SECONDS) break;
    const plan = planEvent(event, localTeamId, players);
    if (plan !== null) return { eventSerial: event.serial, ...plan };
  }
  return null;
}

function planEvent(
  event: LocalMatchEvent,
  localTeamId: TeamId,
  players: Readonly<Partial<Record<TeamId, CombatCausalityPlayer>>>,
): Omit<CombatCausalityPlan, 'eventSerial'> | null {
  if (event.code === 'CORE_DAMAGED') {
    const remaining = Math.max(0, Math.min(100, Math.round(event.value ?? 0)));
    if (event.teamId === localTeamId) {
      return {
        text: `界心受击 · ${sourceText(event, players)} · 剩余 ${remaining}%`,
        tone: 'danger',
      };
    }
    if (event.sourceId === localTeamId) {
      return {
        text: `突袭奏效 · 敌方界心剩余 ${remaining}%`,
        tone: 'success',
      };
    }
    return null;
  }
  if (event.teamId !== localTeamId) return null;
  switch (event.code) {
    case 'ACTIVE_SKILL':
      return {
        text: `战技命中 ${Math.max(0, Math.round(event.value ?? 0))} 个目标`,
        tone: 'success',
      };
    case 'RETREAT_INTERRUPTED':
      return { text: '归城被打断 · 遭受攻击', tone: 'danger' };
    case 'RETREAT_COMPLETE':
      return { text: '已归城 · 资源将自动投放', tone: 'success' };
    default:
      return null;
  }
}

function sourceText(
  event: LocalMatchEvent,
  players: Readonly<Partial<Record<TeamId, CombatCausalityPlayer>>>,
): string {
  if (event.message.length > 0 && event.message !== event.code) return event.message;
  const source = event.sourceId as TeamId | undefined;
  return source !== undefined && players[source] !== undefined
    ? `${players[source]?.displayName ?? source}突袭`
    : '妖潮突破';
}
