import type { ActorAction, Facing } from '../../domain/PresentationState';
import {
  validateRuntimeArtManifest,
  type ActorVisualDefinition,
  type RuntimeArtManifest,
  type SpriteAnimationDefinition,
} from './ArtManifest';

export interface RuntimeNamedFrame {
  readonly name: string;
}

export class RuntimeArtCatalog<TFrame extends RuntimeNamedFrame = RuntimeNamedFrame> {
  private readonly animations: ReadonlyMap<string, SpriteAnimationDefinition>;
  private readonly actors: ReadonlyMap<string, ActorVisualDefinition>;
  private readonly frames: ReadonlyMap<string, TFrame>;

  private constructor(
    animations: ReadonlyMap<string, SpriteAnimationDefinition>,
    actors: ReadonlyMap<string, ActorVisualDefinition>,
    frames: ReadonlyMap<string, TFrame>,
  ) {
    this.animations = animations;
    this.actors = actors;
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
    for (const actor of manifest.actors) {
      actors.set(actor.assetId, actor);
      for (const animation of actor.animations) {
        animations.set(
          RuntimeArtCatalog.key(actor.assetId, animation.action, animation.facing),
          animation,
        );
      }
    }
    const frames = new Map<string, TLoadedFrame>();
    for (const frame of loadedFrames) frames.set(frame.name, frame);
    return new RuntimeArtCatalog(animations, actors, frames);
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

  public getFrame(frameName: string): TFrame | null {
    return this.frames.get(frameName) ?? null;
  }

  private static key(assetId: string, action: ActorAction, facing: Facing): string {
    return `${assetId}/${action}/${facing}`;
  }
}
