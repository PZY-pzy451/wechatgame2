import { Color, Node, Sprite, SpriteFrame, UITransform } from 'cc';

import type { WorldPoint } from '../../simulation/LocalMatchSimulation';
import type { RuntimeArtCatalog } from './RuntimeArtCatalog';

export interface StaticSpriteState {
  readonly position: WorldPoint;
  readonly width: number;
  readonly height: number;
  readonly anchorX?: number;
  readonly anchorY?: number;
  readonly opacity?: number;
}

export class PooledStaticSprite {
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
    state: StaticSpriteState,
    assetId: string,
    frameIndex: number,
    catalog: RuntimeArtCatalog<SpriteFrame>,
  ): boolean {
    const frame = catalog.getStaticFrame(assetId, frameIndex);
    if (frame === null) return this.hide();

    this.sprite.spriteFrame = frame;
    const opacity = state.opacity ?? 255;
    this.sprite.color = opacity === 255 ? Color.WHITE : new Color(255, 255, 255, opacity);
    this.transform.setAnchorPoint(state.anchorX ?? 0.5, state.anchorY ?? 0.5);
    this.transform.setContentSize(state.width, state.height);
    this.node.setPosition(state.position.x, state.position.y);
    this.node.active = true;
    return true;
  }

  public hide(): false {
    this.node.active = false;
    this.sprite.spriteFrame = null;
    return false;
  }
}
