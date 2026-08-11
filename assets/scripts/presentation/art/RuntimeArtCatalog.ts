import type { ActorAction, Facing } from '../../domain/PresentationState';
import {
  validateRuntimeArtManifest,
  type ActorVisualDefinition,
  type AnimationProvenance,
  type RuntimeArtManifest,
  type SpriteAnimationDefinition,
  type StaticSpriteDefinition,
} from './ArtManifest';

export interface RuntimeNamedFrame {
  readonly name: string;
}

export interface AnimationResolution {
  readonly animation: SpriteAnimationDefinition;
  readonly fallback: boolean;
  readonly mirrored: boolean;
  readonly provenance: AnimationProvenance;
}

export class RuntimeArtCatalog<TFrame extends RuntimeNamedFrame = RuntimeNamedFrame> {
  private readonly animations: ReadonlyMap<string, SpriteAnimationDefinition>;
  private readonly actors: ReadonlyMap<string, ActorVisualDefinition>;
  private readonly staticSprites: ReadonlyMap<string, StaticSpriteDefinition>;
  private readonly frames: ReadonlyMap<string, TFrame>;

  private constructor(
    animations: ReadonlyMap<string, SpriteAnimationDefinition>,
    actors: ReadonlyMap<string, ActorVisualDefinition>,
    staticSprites: ReadonlyMap<string, StaticSpriteDefinition>,
    frames: ReadonlyMap<string, TFrame>,
  ) {
    this.animations = animations;
    this.actors = actors;
    this.staticSprites = staticSprites;
    this.frames = frames;
  }

  public static from<TLoadedFrame extends RuntimeNamedFrame = RuntimeNamedFrame>(
    manifest: RuntimeArtManifest,
    loadedFrames: readonly TLoadedFrame[] = [],
  ): RuntimeArtCatalog<TLoadedFrame> {
    const errors = validateRuntimeArtManifest(manifest);
    if (errors.length > 0) throw new Error(errors.join('\n'));

    const animations = new Map<string, SpriteAnimationDefinition>();
    const actors = new Map<string, ActorVisualDefinition>();
    const staticSprites = new Map<string, StaticSpriteDefinition>();
    for (const actor of manifest.actors) {
      actors.set(actor.assetId, actor);
      for (const animation of actor.animations) {
        animations.set(
          RuntimeArtCatalog.key(actor.assetId, animation.action, animation.facing),
          animation,
        );
      }
    }
    for (const sprite of manifest.sprites ?? []) staticSprites.set(sprite.assetId, sprite);
    const frames = new Map<string, TLoadedFrame>();
    for (const frame of loadedFrames) frames.set(frame.name, frame);
    return new RuntimeArtCatalog(animations, actors, staticSprites, frames);
  }

  public getActor(assetId: string): ActorVisualDefinition | null {
    return this.actors.get(assetId) ?? null;
  }

  public getAnimation(
    assetId: string,
    action: ActorAction,
    facing: Facing,
  ): SpriteAnimationDefinition | null {
    return this.animations.get(RuntimeArtCatalog.key(assetId, action, facing)) ?? null;
  }

  public getAnimationWithFallback(
    assetId: string,
    action: ActorAction,
    facing: Facing,
  ): SpriteAnimationDefinition | null {
    return this.resolveAnimation(assetId, action, facing)?.animation ?? null;
  }

  public resolveAnimation(
    assetId: string,
    action: ActorAction,
    facing: Facing,
  ): AnimationResolution | null {
    const exact = this.getAnimation(assetId, action, facing);
    if (exact !== null) return {
      animation: exact,
      fallback: false,
      mirrored: false,
      provenance: exact.provenance,
    };
    if (facing === 'left' || facing === 'right') {
      const opposite = facing === 'left' ? 'right' : 'left';
      const mirrored = this.getAnimation(assetId, action, opposite);
      if (mirrored !== null) return {
        animation: mirrored,
        fallback: false,
        mirrored: true,
        provenance: mirrored.provenance,
      };
    }
    const actionFacingOrder: readonly Facing[] = facing === 'up'
      ? ['right', 'left', 'down']
      : facing === 'down'
        ? ['right', 'left', 'up']
        : ['down', 'up'];
    for (const alternateFacing of actionFacingOrder) {
      const alternateAction = this.getAnimation(assetId, action, alternateFacing);
      if (alternateAction !== null) {
        return {
          animation: alternateAction,
          fallback: true,
          mirrored: false,
          provenance: alternateAction.provenance,
        };
      }
    }
    const idleFacing = this.getAnimation(assetId, 'idle', facing);
    if (idleFacing !== null) return {
      animation: idleFacing,
      fallback: true,
      mirrored: false,
      provenance: idleFacing.provenance,
    };
    const idleDown = this.getAnimation(assetId, 'idle', 'down');
    return idleDown === null ? null : {
      animation: idleDown,
      fallback: true,
      mirrored: false,
      provenance: idleDown.provenance,
    };
  }

  public getFrame(frameName: string): TFrame | null {
    return this.frames.get(frameName) ?? null;
  }

  public getStaticFrame(assetId: string, stateIndex = 0): TFrame | null {
    const definition = this.staticSprites.get(assetId);
    const frameName = definition?.frames[stateIndex];
    return frameName === undefined ? null : this.getFrame(frameName);
  }

  private static key(assetId: string, action: ActorAction, facing: Facing): string {
    return `${assetId}/${action}/${facing}`;
  }
}
