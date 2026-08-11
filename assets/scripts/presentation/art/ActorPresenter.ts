import { Color, Node, SpriteFrame } from 'cc';

import type { ActorAction, Facing } from '../../domain/PresentationState';
import { planHeroProgressionAppearance } from '../../domain/HeroProgressionPresentation';
import type {
  LocalMatchSnapshot,
  LocalMonsterSnapshot,
  LocalPlayerSnapshot,
  TeamId,
  WorldPoint,
} from '../../simulation/LocalMatchSimulation';
import { CocosNodePool } from '../CocosNodePool';
import { positionActorOutsideHome } from '../../army/SquadFormation';
import {
  heroAssetId,
  monsterAssetId,
  squadMemberAssetId,
  squadSpriteDimensions,
  squadTintChannels,
} from './ActorAssetMapping';
import { PooledSpriteActor } from './PooledSpriteActor';
import type { RuntimeArtCatalog } from './RuntimeArtCatalog';
import { resolveActorArtMode } from './ActorArtCoverage';

export type ArtMode = 'graybox' | 'partial' | 'hybrid' | 'full';

export interface SquadPresentationState {
  readonly id: string;
  readonly teamId: TeamId;
  readonly position: WorldPoint;
  readonly slotIndex: number;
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
  readonly fallbackAnimationKeys: ReadonlySet<string>;
  readonly hybridAnimationKeys: ReadonlySet<string>;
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
  private readonly fallbackAnimationKeys = new Set<string>();
  private readonly observedFallbackAnimationKeys = new Set<string>();
  private readonly hybridAnimationKeys = new Set<string>();
  private readonly observedHybridAnimationKeys = new Set<string>();
  private readonly result: {
    heroTeamIds: ReadonlySet<TeamId>;
    monsterIds: ReadonlySet<string>;
    squadIds: ReadonlySet<string>;
    fallbackAnimationKeys: ReadonlySet<string>;
    hybridAnimationKeys: ReadonlySet<string>;
    artMode: ArtMode;
  } = {
    heroTeamIds: this.heroTeamIds,
    monsterIds: this.monsterIds,
    squadIds: this.squadIds,
    fallbackAnimationKeys: this.fallbackAnimationKeys,
    hybridAnimationKeys: this.hybridAnimationKeys,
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
    this.fallbackAnimationKeys.clear();
    this.hybridAnimationKeys.clear();
    this.heroData.length = 0;
    for (const teamId of snapshot.teamIds) {
      const player = snapshot.players[teamId];
      if (!player.eliminated) this.heroData.push(player);
    }

    this.heroPool.sync(this.heroData, (actor, player) => {
      const appearance = planHeroProgressionAppearance(player.resourceContribution.formStage);
      const configureResult = actor.configure({
        position: positionActorOutsideHome(player.position, player.homePosition, 76),
        facing: player.facing,
        actionState: player.actionState,
        actionStartedAt: player.actionStartedAt,
        width: 58,
        height: 76,
        scale: player.growth.heroScale * appearance.scale,
        tint: new Color(appearance.tint.r, appearance.tint.g, appearance.tint.b, 255),
      }, heroAssetId(player.id), this.catalog, snapshot.elapsedSeconds, this.reducedMotion);
      if (configureResult !== 'missing') {
        this.heroTeamIds.add(player.id);
        if (configureResult === 'fallback') this.recordFallback(heroAssetId(player.id), player.actionState, player.facing);
        if (configureResult === 'hybrid') this.recordHybrid(heroAssetId(player.id), player.actionState, player.facing);
      }
    });

    this.monsterPool.sync(snapshot.monsters, (actor, monster) => {
      const assetId = monsterAssetId(monster);
      const configureResult = actor.configure({
        position: monster.position,
        facing: monster.facing,
        actionState: monster.actionState,
        actionStartedAt: monster.actionStartedAt,
        width: monsterWidth(monster),
        height: monsterHeight(monster),
        scale: monster.visualScale,
      }, assetId, this.catalog, snapshot.elapsedSeconds, this.reducedMotion);
      if (configureResult !== 'missing') {
        this.monsterIds.add(monster.id);
        if (configureResult === 'fallback') this.recordFallback(assetId, monster.actionState, monster.facing);
        if (configureResult === 'hybrid') this.recordHybrid(assetId, monster.actionState, monster.facing);
      }
    });

    this.squadPool.sync(squads, (actor, member) => {
      const dimensions = squadSpriteDimensions(member.visualMemberCount);
      const assetId = squadMemberAssetId(member.visualMemberCount, member.slotIndex);
      const configureResult = actor.configure({
        position: member.position,
        facing: member.facing,
        actionState: member.actionState,
        actionStartedAt: member.actionStartedAt,
        width: dimensions.width,
        height: dimensions.height,
        scale: 1,
        tint: teamTint(member.teamId),
      }, assetId, this.catalog, snapshot.elapsedSeconds, this.reducedMotion);
      if (configureResult !== 'missing') {
        this.squadIds.add(member.id);
        if (configureResult === 'fallback') this.recordFallback(assetId, member.actionState, member.facing);
        if (configureResult === 'hybrid') this.recordHybrid(assetId, member.actionState, member.facing);
      }
    });

    const potentialCount = this.heroData.length + snapshot.monsters.length + squads.length;
    const presentedCount = this.heroTeamIds.size + this.monsterIds.size + this.squadIds.size;
    this.artMode = resolveActorArtMode(
      potentialCount,
      presentedCount,
      this.fallbackAnimationKeys.size,
      this.hybridAnimationKeys.size,
    );
    this.result.artMode = this.artMode;
    return this.result;
  }

  public get mode(): ArtMode {
    return this.artMode;
  }

  public get animationFallbacks(): ReadonlySet<string> {
    return this.observedFallbackAnimationKeys;
  }

  public get animationHybrids(): ReadonlySet<string> {
    return this.observedHybridAnimationKeys;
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

  private recordFallback(assetId: string, action: string, facing: string): void {
    const key = `${assetId}/${action}/${facing}`;
    this.fallbackAnimationKeys.add(key);
    this.observedFallbackAnimationKeys.add(key);
  }

  private recordHybrid(assetId: string, action: string, facing: string): void {
    const key = `${assetId}/${action}/${facing}`;
    this.hybridAnimationKeys.add(key);
    this.observedHybridAnimationKeys.add(key);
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
  const channels = squadTintChannels(teamId);
  return new Color(channels.r, channels.g, channels.b, 255);
}
