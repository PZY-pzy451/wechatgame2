import type { MonsterArchetype } from '../../ai/MonsterBrain';
import type { TeamId } from '../../simulation/LocalMatchSimulation';

export const PRESENTATION_POOL_BUDGETS = {
  hero: 4,
  monster: 80,
  squad: 80,
} as const;

const SPECIAL_MONSTER_ASSET: Readonly<Record<Exclude<MonsterArchetype, 'melee'>, string>> = {
  ranged: 'MON-RANGED-001',
  siege: 'MON-SIEGE-001',
  elite: 'MON-ELITE-001',
  boss: 'MON-BOSS-001',
};

export function heroAssetId(teamId: TeamId): string {
  return `HERO-${teamId.toUpperCase()}`;
}

export function squadAssetId(visualMemberCount: number): string {
  if (visualMemberCount <= 3) return 'SQUAD-001';
  if (visualMemberCount <= 8) return 'SQUAD-002';
  if (visualMemberCount <= 15) return 'SQUAD-003';
  return 'SQUAD-004';
}

export function squadSpriteDimensions(visualMemberCount: number): Readonly<{
  width: number;
  height: number;
}> {
  if (visualMemberCount <= 3) return { width: 28, height: 34 };
  if (visualMemberCount <= 8) return { width: 32, height: 40 };
  if (visualMemberCount <= 15) return { width: 36, height: 44 };
  return { width: 38, height: 52 };
}

export function monsterAssetId(monster: {
  readonly id: string;
  readonly archetype: MonsterArchetype;
}): string {
  if (monster.archetype !== 'melee') return SPECIAL_MONSTER_ASSET[monster.archetype];
  const variant = stableIdNumber(monster.id) % 3 + 1;
  return `MON-MELEE-00${variant}`;
}

function stableIdNumber(id: string): number {
  const numericSuffix = id.match(/(\d+)(?!.*\d)/)?.[1];
  if (numericSuffix !== undefined) return Number(numericSuffix);
  let hash = 2_166_136_261;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}
