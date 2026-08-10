import { Color, Node, SpriteFrame } from 'cc';

import type { ActorAction, Facing } from '../../domain/PresentationState';
import type {
  LocalMatchSnapshot,
  LocalMonsterSnapshot,
  LocalPlayerSnapshot,
  TeamId,
  WorldPoint,
} from '../../simulation/LocalMatchSimulation';
import { CocosNodePool } from '../CocosNodePool';
import { UI_COLORS } from '../UiKit';
import {
  heroAssetId,
  monsterAssetId,
  squadAssetId,
  squadSpriteDimensions,
} from './ActorAssetMapping';
import { PooledSpriteActor } from './PooledSpriteActor';
import type { RuntimeArtCatalog } from './RuntimeArtCatalog';

export type ArtMode = 'graybox' | 'partial' | 'full';

export interface SquadPresentationState {
  readonly id: string;
  readonly teamId: TeamId;
  readonly position: WorldPoint;
  readonly tier: number;
  readonly visualMemberCount: number;
  readonly facing: Facing;
  readonly actionState: ActorAction;
  readonly actionStartedAt: number;
}

export interface ActorPresentationResult {
  readonly heroTeamIds: ReadonlySet<TeamId>;
  readonly monsterIds: ReadonlySet<string>;
  readonly squadIds: ReadonlySet<string>;
  readonly artMode: ArtMode;
}

export interface SpritePoolCounts {
  readonly hero: number;
  readonly monster: number;
  readonly squad: number;
}

export class ActorPresenter {
  private readonly heroPool: CocosNodePool<PooledSpriteActor>;
  private readonly monsterPool: CocosNodePool<PooledSpriteActor>;
  private readonly squadPool: CocosNodePool<PooledSpriteActor>;
  private readonly heroData: LocalPlayerSnapshot[] = [];
  private readonly heroTeamIds = new Set<TeamId>();
  private readonly monsterIds = new Set<string>();
  private readonly squadIds = new Set<string>();
  private readonly result: {
    heroTeamIds: ReadonlySet<TeamId>;
    monsterIds: ReadonlySet<string>;
    squadIds: ReadonlySet<string>;
    artMode: ArtMode;
  } = {
    heroTeamIds: this.heroTeamIds,
    monsterIds: this.monsterIds,
    squadIds: this.squadIds,
    artMode: 'graybox',
  };
  private artMode: ArtMode = 'graybox';

  public constructor(
    private readonly parent: Node,
    private readonly catalog: RuntimeArtCatalog<SpriteFrame>,
    private reducedMotion = false,
  ) {
    this.heroPool = this.createPool('HeroSprite');
    this.monsterPool = this.createPool('MonsterSprite');
    this.squadPool = this.createPool('SquadSprite');
  }

  public render(
    snapshot: LocalMatchSnapshot,
    squads: readonly SquadPresentationState[],
  ): ActorPresentationResult {
    this.heroTeamIds.clear();
    this.monsterIds.clear();
    this.squadIds.clear();
    this.heroData.length = 0;
    for (const teamId of snapshot.teamIds) {
      const player = snapshot.players[teamId];
      if (!player.eliminated) this.heroData.push(player);
    }

    this.heroPool.sync(this.heroData, (actor, player) => {
      if (actor.configure({
        position: player.position,
        facing: player.facing,
        actionState: player.actionState,
        actionStartedAt: player.actionStartedAt,
        width: 58,
        height: 76,
        scale: player.growth.heroScale,
      }, heroAssetId(player.id), this.catalog, snapshot.elapsedSeconds, this.reducedMotion)) {
        this.heroTeamIds.add(player.id);
      }
    });

    this.monsterPool.sync(snapshot.monsters, (actor, monster) => {
      if (actor.configure({
        position: monster.position,
        facing: monster.facing,
        actionState: monster.actionState,
        actionStartedAt: monster.actionStartedAt,
        width: monsterWidth(monster),
        height: monsterHeight(monster),
        scale: monster.visualScale,
      }, monsterAssetId(monster), this.catalog, snapshot.elapsedSeconds, this.reducedMotion)) {
        this.monsterIds.add(monster.id);
      }
    });

    this.squadPool.sync(squads, (actor, member) => {
      const dimensions = squadSpriteDimensions(member.visualMemberCount);
      if (actor.configure({
        position: member.position,
        facing: member.facing,
        actionState: member.actionState,
        actionStartedAt: member.actionStartedAt,
        width: dimensions.width,
        height: dimensions.height,
        scale: 1,
        tint: teamTint(member.teamId),
      }, squadAssetId(member.visualMemberCount), this.catalog, snapshot.elapsedSeconds, this.reducedMotion)) {
        this.squadIds.add(member.id);
      }
    });

    const potentialCount = this.heroData.length + snapshot.monsters.length + squads.length;
    const presentedCount = this.heroTeamIds.size + this.monsterIds.size + this.squadIds.size;
    this.artMode = presentedCount === 0
      ? 'graybox'
      : presentedCount === potentialCount ? 'full' : 'partial';
    this.result.artMode = this.artMode;
    return this.result;
  }

  public get mode(): ArtMode {
    return this.artMode;
  }

  public get poolCounts(): SpritePoolCounts {
    return {
      hero: this.heroPool.createdCount,
      monster: this.monsterPool.createdCount,
      squad: this.squadPool.createdCount,
    };
  }

  public setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion;
  }

  public destroy(): void {
    this.heroPool.destroy();
    this.monsterPool.destroy();
    this.squadPool.destroy();
  }

  private createPool(nodeName: string): CocosNodePool<PooledSpriteActor> {
    return new CocosNodePool(
      () => {
        const node = new Node(nodeName);
        this.parent.addChild(node);
        return new PooledSpriteActor(node);
      },
      (actor, active) => {
        actor.node.active = active;
        if (!active) actor.hide();
      },
      (actor) => actor.node.destroy(),
    );
  }
}

function monsterWidth(monster: LocalMonsterSnapshot): number {
  switch (monster.archetype) {
    case 'boss': return 76;
    case 'siege': return 72;
    case 'elite': return 62;
    case 'ranged': return 52;
    case 'melee': return 50;
  }
}

function monsterHeight(monster: LocalMonsterSnapshot): number {
  switch (monster.archetype) {
    case 'boss': return 58;
    case 'siege': return 54;
    case 'elite': return 64;
    case 'ranged': return 58;
    case 'melee': return 54;
  }
}

function teamTint(teamId: TeamId): Color {
  switch (teamId) {
    case 'blue': return UI_COLORS.blue;
    case 'red': return UI_COLORS.red;
    case 'amber': return UI_COLORS.amber;
    case 'violet': return UI_COLORS.violet;
  }
}
