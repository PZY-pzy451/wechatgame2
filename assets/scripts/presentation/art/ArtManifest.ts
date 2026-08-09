import type { ActorAction, Facing } from '../../domain/PresentationState';

export interface SpriteAnimationDefinition {
  readonly action: ActorAction;
  readonly facing: Facing;
  readonly fps: number;
  readonly loop: boolean;
  readonly frames: readonly string[];
}

export interface ActorVisualDefinition {
  readonly assetId: string;
  readonly anchor: {
    readonly x: number;
    readonly y: number;
  };
  readonly animations: readonly SpriteAnimationDefinition[];
}

export interface StaticSpriteDefinition {
  readonly assetId: string;
  readonly frames: readonly string[];
}

export interface RuntimeArtManifest {
  readonly version: 1;
  readonly sprites: readonly StaticSpriteDefinition[];
  readonly actors: readonly ActorVisualDefinition[];
}

export function validateRuntimeArtManifest(manifest: RuntimeArtManifest): string[] {
  const errors: string[] = [];
  const actorIds = new Set<string>();
  const staticIds = new Set<string>();

  if (manifest.version !== 1) errors.push(`unsupported manifest version: ${manifest.version}`);

  for (const sprite of manifest.sprites ?? []) {
    if (staticIds.has(sprite.assetId)) {
      errors.push(`duplicate static sprite id: ${sprite.assetId}`);
    }
    staticIds.add(sprite.assetId);
    if (sprite.frames.length === 0) {
      errors.push(`empty static sprite frames: ${sprite.assetId}`);
    }
  }

  for (const actor of manifest.actors) {
    if (actorIds.has(actor.assetId)) errors.push(`duplicate actor id: ${actor.assetId}`);
    actorIds.add(actor.assetId);

    if (
      !Number.isFinite(actor.anchor.x)
      || !Number.isFinite(actor.anchor.y)
      || actor.anchor.x < 0
      || actor.anchor.x > 1
      || actor.anchor.y < 0
      || actor.anchor.y > 1
    ) {
      errors.push(`invalid anchor: ${actor.assetId}`);
    }

    const animationKeys = new Set<string>();
    for (const animation of actor.animations) {
      const suffix = `${animation.action}/${animation.facing}`;
      if (animationKeys.has(suffix)) {
        errors.push(`duplicate animation: ${actor.assetId}/${suffix}`);
      }
      animationKeys.add(suffix);
      if (!Number.isFinite(animation.fps) || animation.fps < 1 || animation.fps > 30) {
        errors.push(`invalid fps: ${actor.assetId}/${suffix}`);
      }
      if (animation.frames.length === 0) {
        errors.push(`empty frames: ${actor.assetId}/${suffix}`);
      }
    }
  }

  return errors.sort();
}
