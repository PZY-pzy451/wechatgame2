import { Color, Node, Sprite, SpriteFrame, UITransform } from 'cc';

import type { ActorAction, Facing } from '../../domain/PresentationState';
import type { WorldPoint } from '../../simulation/LocalMatchSimulation';
import { resolveFrame } from './AnimationFrameResolver';
import type { RuntimeArtCatalog } from './RuntimeArtCatalog';

export interface PooledSpriteActorState {
  readonly position: WorldPoint;
  readonly facing: Facing;
  readonly actionState: ActorAction;
  readonly actionStartedAt: number;
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly flipX?: boolean;
  readonly tint?: Color;
}

export class PooledSpriteActor {
  public readonly node: Node;
  private readonly sprite: Sprite;
  private readonly transform: UITransform;

  public constructor(node: Node) {
    this.node = node;
    this.transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    this.sprite = node.getComponent(Sprite) ?? node.addComponent(Sprite);
    this.sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    this.node.active = false;
  }

  public configure(
    state: PooledSpriteActorState,
    assetId: string,
    catalog: RuntimeArtCatalog<SpriteFrame>,
    now: number,
  ): boolean {
    const actor = catalog.getActor(assetId);
    const animation = catalog.getAnimation(assetId, state.actionState, state.facing);
    if (actor === null || animation === null) return this.hide();

    const frame = catalog.getFrame(resolveFrame(animation, state.actionStartedAt, now));
    if (frame === null) return this.hide();

    this.sprite.spriteFrame = frame;
    this.sprite.color = state.tint ?? Color.WHITE;
    this.transform.setAnchorPoint(actor.anchor.x, actor.anchor.y);
    this.transform.setContentSize(state.width, state.height);
    this.node.setPosition(state.position.x, state.position.y);
    const horizontalScale = state.flipX === true ? -state.scale : state.scale;
    this.node.setScale(horizontalScale, state.scale, 1);
    this.node.active = true;
    return true;
  }

  public hide(): false {
    this.node.active = false;
    this.sprite.spriteFrame = null;
    return false;
  }
}
