export type TargetCueKind = 'local-target' | 'enemy-aggro' | 'monster-aggro';
export type TargetCueShape = 'solid-crescent' | 'notched-horns' | 'beast-eye';
export type TargetCueTargetKind = 'hero' | 'core' | 'monster' | 'building';

export interface TargetCuePoint {
  readonly x: number;
  readonly y: number;
}

export interface TargetCuePlayer {
  readonly id: string;
  readonly position: TargetCuePoint;
  readonly homePosition: TargetCuePoint;
  readonly eliminated: boolean;
  readonly respawnRemaining: number;
  readonly combatTargetId: string | null;
  readonly botIntentTargetId: string | null;
}

export interface TargetCueMonster {
  readonly id: string;
  readonly position: TargetCuePoint;
  readonly hp: number;
  readonly targetTeamId: string;
  readonly targetKind: 'core' | 'hero' | 'squad' | 'tower' | 'wall';
  readonly targetId: string;
}

export interface TargetCueBuilding {
  readonly id: string;
  readonly position: TargetCuePoint;
  readonly hp: number;
}

export interface TargetCueWorld {
  readonly players: readonly TargetCuePlayer[];
  readonly monsters: readonly TargetCueMonster[];
  readonly buildings: readonly TargetCueBuilding[];
}

export interface TargetCuePlan {
  readonly kind: TargetCueKind;
  readonly shape: TargetCueShape;
  readonly sourceId: string;
  readonly targetId: string;
  readonly targetKind: TargetCueTargetKind;
  readonly position: TargetCuePoint;
}

interface ResolvedTarget {
  readonly id: string;
  readonly kind: TargetCueTargetKind;
  readonly position: TargetCuePoint;
}

function resolveTarget(world: TargetCueWorld, targetId: string): ResolvedTarget | null {
  if (targetId.endsWith('-core')) {
    const teamId = targetId.slice(0, -'-core'.length);
    const player = world.players.find((candidate) => candidate.id === teamId && !candidate.eliminated);
    return player === undefined
      ? null
      : { id: targetId, kind: 'core', position: player.homePosition };
  }

  const player = world.players.find(
    (candidate) => candidate.id === targetId && !candidate.eliminated && candidate.respawnRemaining <= 0,
  );
  if (player !== undefined) return { id: targetId, kind: 'hero', position: player.position };
  const monster = world.monsters.find((candidate) => candidate.id === targetId && candidate.hp > 0);
  if (monster !== undefined) return { id: targetId, kind: 'monster', position: monster.position };
  const building = world.buildings.find((candidate) => candidate.id === targetId && candidate.hp > 0);
  return building === undefined
    ? null
    : { id: targetId, kind: 'building', position: building.position };
}

export function planTargetCues(
  world: TargetCueWorld,
  localPlayerId: string,
): readonly TargetCuePlan[] {
  const local = world.players.find(
    (player) => player.id === localPlayerId && !player.eliminated && player.respawnRemaining <= 0,
  );
  if (local === undefined) return [];

  const cues: TargetCuePlan[] = [];
  if (local.combatTargetId !== null) {
    const target = resolveTarget(world, local.combatTargetId);
    if (target !== null) {
      cues.push({
        kind: 'local-target',
        shape: 'solid-crescent',
        sourceId: local.id,
        targetId: target.id,
        targetKind: target.kind,
        position: target.position,
      });
    }
  }

  const hostile = world.players
    .filter((player) =>
      player.id !== local.id
      && !player.eliminated
      && player.respawnRemaining <= 0
      && (
        player.combatTargetId === local.id
        || player.botIntentTargetId === local.id
        || player.botIntentTargetId === `${local.id}-core`
      )
    )
    .sort((left, right) =>
      Number(right.combatTargetId === local.id) - Number(left.combatTargetId === local.id)
      || left.id.localeCompare(right.id)
    )[0];
  if (hostile !== undefined) {
    const targetId = hostile.combatTargetId === local.id ? local.id : `${local.id}-core`;
    const target = resolveTarget(world, targetId);
    if (target !== null) {
      cues.push({
        kind: 'enemy-aggro',
        shape: 'notched-horns',
        sourceId: hostile.id,
        targetId: target.id,
        targetKind: target.kind,
        position: target.position,
      });
    }
  }

  const monster = world.monsters
    .filter((candidate) => candidate.hp > 0 && candidate.targetTeamId === local.id)
    .sort((left, right) =>
      Number(left.targetKind !== 'hero') - Number(right.targetKind !== 'hero')
      || left.id.localeCompare(right.id)
    )[0];
  if (monster !== undefined) {
    const target = resolveTarget(world, monster.targetId)
      ?? (monster.targetKind === 'hero' || monster.targetKind === 'squad'
        ? resolveTarget(world, local.id)
        : resolveTarget(world, `${local.id}-core`));
    if (target !== null) {
      cues.push({
        kind: 'monster-aggro',
        shape: 'beast-eye',
        sourceId: monster.id,
        targetId: target.id,
        targetKind: target.kind,
        position: target.position,
      });
    }
  }

  return cues.slice(0, 3);
}
