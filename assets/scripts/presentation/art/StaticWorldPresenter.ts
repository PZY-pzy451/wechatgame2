import { Node, SpriteFrame } from 'cc';

import {
  basepadFrameIndex,
  buildingStaticVisual,
  coreFrameIndex,
  resourceStaticVisual,
} from '../../domain/StaticWorldPresentation';
import { planCorePresentation } from '../../domain/CorePresentationPlanner';
import { MatchPhase } from '../../battle/MatchPhase';
import type {
  LocalBuildingSnapshot,
  LocalMatchSnapshot,
  LocalPlayerSnapshot,
  TeamId,
} from '../../simulation/LocalMatchSimulation';
import { CocosNodePool } from '../CocosNodePool';
import { PooledStaticSprite } from './PooledStaticSprite';
import type { RuntimeArtCatalog } from './RuntimeArtCatalog';

export interface StaticWorldPresentationResult {
  readonly resourceIds: ReadonlySet<string>;
  readonly buildingIds: ReadonlySet<string>;
  readonly coreTeamIds: ReadonlySet<TeamId>;
  readonly groundPresented: boolean;
  readonly centerPresented: boolean;
  readonly presentedCount: number;
}

export class StaticWorldPresenter {
  private readonly ground: PooledStaticSprite;
  private readonly center: PooledStaticSprite;
  private readonly centerOverlay: PooledStaticSprite;
  private readonly basepadPool: CocosNodePool<PooledStaticSprite>;
  private readonly corePool: CocosNodePool<PooledStaticSprite>;
  private readonly resourcePool: CocosNodePool<PooledStaticSprite>;
  private readonly buildingPool: CocosNodePool<PooledStaticSprite>;
  private readonly resourceIds = new Set<string>();
  private readonly buildingIds = new Set<string>();
  private readonly coreTeamIds = new Set<TeamId>();
  private readonly players: LocalPlayerSnapshot[] = [];
  private readonly result: {
    resourceIds: ReadonlySet<string>;
    buildingIds: ReadonlySet<string>;
    coreTeamIds: ReadonlySet<TeamId>;
    groundPresented: boolean;
    centerPresented: boolean;
    presentedCount: number;
  };

  public constructor(
    groundParent: Node,
    parent: Node,
    private readonly catalog: RuntimeArtCatalog<SpriteFrame>,
  ) {
    this.ground = this.createSprite(groundParent, 'GroundSprite');
    this.center = this.createSprite(parent, 'CenterSprite');
    this.centerOverlay = this.createSprite(parent, 'CenterOverlaySprite');
    this.basepadPool = this.createPool(parent, 'BasepadSprite');
    this.corePool = this.createPool(parent, 'CoreSprite');
    this.resourcePool = this.createPool(parent, 'ResourceSprite');
    this.buildingPool = this.createPool(parent, 'BuildingSprite');
    this.result = {
      resourceIds: this.resourceIds,
      buildingIds: this.buildingIds,
      coreTeamIds: this.coreTeamIds,
      groundPresented: false,
      centerPresented: false,
      presentedCount: 0,
    };
  }

  public render(snapshot: LocalMatchSnapshot): StaticWorldPresentationResult {
    this.resourceIds.clear();
    this.buildingIds.clear();
    this.coreTeamIds.clear();
    this.players.length = 0;
    for (const teamId of snapshot.teamIds) this.players.push(snapshot.players[teamId]);

    const groundPresented = this.ground.configure(
      { position: { x: 0, y: 0 }, width: 1280, height: 720 },
      'ENV-GROUND-001',
      0,
      this.catalog,
    );
    const centerFrame = snapshot.match.phase === MatchPhase.FinalCollapse ? 3 : 0;
    const centerPresented = this.center.configure(
      { position: { x: 0, y: 0 }, width: 144, height: 112 },
      'ENV-CENTER-001',
      centerFrame,
      this.catalog,
    );
    const centerOwner = snapshot.centerObjectiveOwnerId;
    const overlayPresented = centerOwner === null
      ? this.centerOverlay.hide()
      : this.centerOverlay.configure(
        { position: { x: 0, y: 0 }, width: 112, height: 88 },
        'ENV-CENTER-OVERLAY-001',
        basepadFrameIndex(centerOwner),
        this.catalog,
      );

    let basepadCount = 0;
    this.basepadPool.sync(this.players, (sprite, player) => {
      const plan = planCorePresentation(player.growth.baseTier);
      if (sprite.configure(
        {
          position: player.homePosition,
          width: plan.basepadWidth,
          height: plan.basepadHeight,
        },
        'ENV-BASEPAD-001',
        basepadFrameIndex(player.id),
        this.catalog,
      )) basepadCount += 1;
    });
    this.corePool.sync(this.players, (sprite, player) => {
      const tier = player.growth.baseTier;
      const plan = planCorePresentation(tier);
      if (sprite.configure(
        {
          position: player.homePosition,
          width: plan.coreWidth,
          height: plan.coreHeight,
          anchorY: 0.32,
        },
        'BLD-CORE-001',
        coreFrameIndex(tier),
        this.catalog,
      )) this.coreTeamIds.add(player.id);
    });
    this.resourcePool.sync(snapshot.resources, (sprite, resource) => {
      const visual = resourceStaticVisual(resource);
      if (sprite.configure(
        {
          position: resource.position,
          width: resource.rare ? 84 : 82,
          height: resource.rare ? 72 : 66,
          anchorY: 0.35,
        },
        visual.assetId,
        visual.frameIndex,
        this.catalog,
      )) this.resourceIds.add(resource.id);
    });
    this.buildingPool.sync(snapshot.buildings, (sprite, building) => {
      const visual = buildingStaticVisual(building);
      const size = buildingSize(building);
      if (sprite.configure(
        { position: building.position, ...size, anchorY: 0.25 },
        visual.assetId,
        visual.frameIndex,
        this.catalog,
      )) this.buildingIds.add(building.id);
    });

    this.result.groundPresented = groundPresented;
    this.result.centerPresented = centerPresented;
    this.result.presentedCount = Number(groundPresented) + Number(centerPresented)
      + Number(overlayPresented) + this.coreTeamIds.size + this.resourceIds.size
      + this.buildingIds.size + basepadCount;
    return this.result;
  }

  public get createdCount(): number {
    return 3 + this.basepadPool.createdCount + this.corePool.createdCount
      + this.resourcePool.createdCount + this.buildingPool.createdCount;
  }

  public destroy(): void {
    this.ground.node.destroy();
    this.center.node.destroy();
    this.centerOverlay.node.destroy();
    this.basepadPool.destroy();
    this.corePool.destroy();
    this.resourcePool.destroy();
    this.buildingPool.destroy();
  }

  private createSprite(parent: Node, name: string): PooledStaticSprite {
    const node = new Node(name);
    parent.addChild(node);
    return new PooledStaticSprite(node);
  }

  private createPool(parent: Node, name: string): CocosNodePool<PooledStaticSprite> {
    return new CocosNodePool(
      () => this.createSprite(parent, name),
      (sprite, active) => {
        sprite.node.active = active;
        if (!active) sprite.hide();
      },
      (sprite) => sprite.node.destroy(),
    );
  }
}

function buildingSize(building: LocalBuildingSnapshot): { readonly width: number; readonly height: number } {
  if (building.level <= 0) return { width: 66, height: 48 };
  const tier = Math.min(3, building.level);
  switch (building.buildingType) {
    case 'tower': return { width: 58 + 18 * tier, height: 76 + 25 * tier };
    case 'barracks': return { width: 84 + 24 * tier, height: 64 + 17 * tier };
    case 'territoryMarker': return { width: 50 + 15 * tier, height: 70 + 24 * tier };
  }
}
