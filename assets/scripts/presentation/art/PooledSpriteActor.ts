import { Color, Node, Sprite, SpriteFrame, UIOpacity, UITransform } from 'cc';

import type { ActorAction, Facing } from '../../domain/PresentationState';
import type { WorldPoint } from '../../simulation/LocalMatchSimulation';
import { resolveFrame } from './AnimationFrameResolver';
import type { RuntimeArtCatalog } from './RuntimeArtCatalog';
import { resolveActorMotion } from './ActorMotion';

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
  private readonly opacity: UIOpacity;

  public constructor(node: Node) {
    this.node = node;
    this.transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    this.sprite = node.getComponent(Sprite) ?? node.addComponent(Sprite);
    this.opacity = node.getComponent(UIOpacity) ?? node.addComponent(UIOpacity);
    this.sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    this.node.active = false;
  }

  public configure(
    state: PooledSpriteActorState,
    assetId: string,
    catalog: RuntimeArtCatalog<SpriteFrame>,
    now: number,
    reducedMotion = false,
  ): boolean {
    const actor = catalog.getActor(assetId);
    const animation = catalog.getAnimationWithFallback(assetId, state.actionState, state.facing);
    if (actor === null || animation === null) return this.hide();

    const frame = catalog.getFrame(resolveFrame(animation, state.actionStartedAt, now));
    if (frame === null) return this.hide();

    this.sprite.spriteFrame = frame;
    this.sprite.color = state.tint ?? Color.WHITE;
    this.transform.setAnchorPoint(actor.anchor.x, actor.anchor.y);
    this.transform.setContentSize(state.width, state.height);
    const motion = resolveActorMotion(
      state.actionState,
      state.facing,
      state.actionStartedAt,
      now,
      reducedMotion,
    );
    this.node.setPosition(state.position.x + motion.offsetX, state.position.y + motion.offsetY);
    const horizontalScale = state.flipX === true ? -state.scale : state.scale;
    this.node.setScale(horizontalScale * motion.scaleX, state.scale * motion.scaleY, 1);
    this.node.setRotationFromEuler(0, 0, motion.rotationDegrees);
    this.opacity.opacity = Math.round(255 * motion.opacity);
    this.node.active = true;
    return true;
  }

  public hide(): false {
    this.node.active = false;
    this.sprite.spriteFrame = null;
    return false;
  }
}
