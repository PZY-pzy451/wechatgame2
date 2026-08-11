import type { ActorAction, Facing } from '../../domain/PresentationState';

export type AnimationProvenance = 'authored' | 'directionAlias' | 'procedural';

export interface SpriteAnimationDefinition {
  readonly action: ActorAction;
  readonly facing: Facing;
  readonly provenance: AnimationProvenance;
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

export interface ActorAnimationCoverageAction {
  readonly action: ActorAction;
  readonly facings: readonly Facing[];
  readonly minimumFrames: number;
}

export interface ActorAnimationCoverageRequirement {
  readonly assetId: string;
  readonly actions: readonly ActorAnimationCoverageAction[];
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
      if (!['authored', 'directionAlias', 'procedural'].includes(animation.provenance)) {
        errors.push(`invalid provenance: ${actor.assetId}/${suffix}`);
      }
    }
  }

  return errors.sort();
}

export function validateActorAnimationCoverage(
  manifest: RuntimeArtManifest,
  requirements: readonly ActorAnimationCoverageRequirement[],
): string[] {
  const actors = new Map(manifest.actors.map((actor) => [actor.assetId, actor]));
  const errors: string[] = [];

  for (const requirement of requirements) {
    const actor = actors.get(requirement.assetId);
    if (actor === undefined) {
      errors.push(`${requirement.assetId}: missing actor`);
      continue;
    }
    const animations = new Map(
      actor.animations.map((animation) => [
        `${animation.action}/${animation.facing}`,
        animation,
      ]),
    );
    for (const action of requirement.actions) {
      for (const facing of action.facings) {
        const animation = animations.get(`${action.action}/${facing}`);
        if (animation === undefined) {
          errors.push(`${requirement.assetId}: missing animation ${action.action}/${facing}`);
          continue;
        }
        if (animation.frames.length < action.minimumFrames) {
          errors.push(
            `${requirement.assetId}: insufficient frames for ${action.action}/${facing}: `
            + `expected >=${action.minimumFrames}, received ${animation.frames.length}`,
          );
        }
      }
    }
  }

  return errors.sort();
}
