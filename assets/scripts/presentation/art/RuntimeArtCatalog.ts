import type { ActorAction, Facing } from '../../domain/PresentationState';
import {
  validateRuntimeArtManifest,
  type RuntimeArtManifest,
  type SpriteAnimationDefinition,
} from './ArtManifest';

export class RuntimeArtCatalog {
  private readonly animations: ReadonlyMap<string, SpriteAnimationDefinition>;

  private constructor(animations: ReadonlyMap<string, SpriteAnimationDefinition>) {
    this.animations = animations;
  }

  public static from(manifest: RuntimeArtManifest): RuntimeArtCatalog {
    const errors = validateRuntimeArtManifest(manifest);
    if (errors.length > 0) throw new Error(errors.join('\n'));

    const animations = new Map<string, SpriteAnimationDefinition>();
    for (const actor of manifest.actors) {
      for (const animation of actor.animations) {
        animations.set(
          RuntimeArtCatalog.key(actor.assetId, animation.action, animation.facing),
          animation,
        );
      }
    }
    return new RuntimeArtCatalog(animations);
  }

  public getAnimation(
    assetId: string,
    action: ActorAction,
    facing: Facing,
  ): SpriteAnimationDefinition | null {
    return this.animations.get(RuntimeArtCatalog.key(assetId, action, facing)) ?? null;
  }

  private static key(assetId: string, action: ActorAction, facing: Facing): string {
    return `${assetId}/${action}/${facing}`;
  }
}
