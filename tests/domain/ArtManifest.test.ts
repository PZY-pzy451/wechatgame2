import { describe, expect, it } from 'vitest';

import {
  validateActorAnimationCoverage,
  validateRuntimeArtManifest,
  type ActorAnimationCoverageRequirement,
  type RuntimeArtManifest,
  type SpriteAnimationDefinition,
} from '../../assets/scripts/presentation/art/ArtManifest';
import { RuntimeArtCatalog } from '../../assets/scripts/presentation/art/RuntimeArtCatalog';
import productionManifest from '../../assets/art/runtime/manifests/art-manifest.json';

const moveDown: SpriteAnimationDefinition = {
  action: 'move',
  facing: 'down',
  provenance: 'authored',
  fps: 10,
  loop: true,
  frames: ['hero_blue_move_down_00', 'hero_blue_move_down_01'],
};

function validManifest(): RuntimeArtManifest {
  return {
    version: 1,
    sprites: [],
    actors: [
      {
        assetId: 'HERO-BLUE',
        anchor: { x: 0.5, y: 0 },
        animations: [moveDown],
      },
    ],
  };
}

describe('runtime art manifest', () => {
  it('rejects duplicate actors and duplicate action-facing pairs', () => {
    const actor = validManifest().actors[0];
    const errors = validateRuntimeArtManifest({
      version: 1,
      sprites: [],
      actors: [
        { ...actor, animations: [moveDown, { ...moveDown }] },
        { ...actor },
      ],
    });

    expect(errors).toContain('duplicate actor id: HERO-BLUE');
    expect(errors).toContain('duplicate animation: HERO-BLUE/move/down');
  });

  it('rejects empty frames, invalid fps, invalid anchors, and unsupported versions', () => {
    const errors = validateRuntimeArtManifest({
      version: 2,
      actors: [
        {
          assetId: 'MON-MELEE-001',
          anchor: { x: -0.1, y: 1.1 },
          animations: [
            { action: 'idle', facing: 'left', fps: 0, loop: true, frames: [] },
            { action: 'hurt', facing: 'right', fps: 31, loop: false, frames: ['hurt_00'] },
          ],
        },
      ],
    } as unknown as RuntimeArtManifest);

    expect(errors).toEqual(expect.arrayContaining([
      'unsupported manifest version: 2',
      'invalid anchor: MON-MELEE-001',
      'invalid fps: MON-MELEE-001/idle/left',
      'empty frames: MON-MELEE-001/idle/left',
      'invalid fps: MON-MELEE-001/hurt/right',
      'invalid provenance: MON-MELEE-001/idle/left',
      'invalid provenance: MON-MELEE-001/hurt/right',
    ]));
  });

  it('retrieves a stable animation and returns null for missing entries', () => {
    const catalog = RuntimeArtCatalog.from(validManifest());

    expect(catalog.getAnimation('HERO-BLUE', 'move', 'down')).toEqual(moveDown);
    expect(catalog.getAnimation('HERO-BLUE', 'attack', 'down')).toBeNull();
    expect(catalog.getAnimation('MON-BOSS-001', 'move', 'down')).toBeNull();
  });

  it('falls back from a missing action to the nearest real idle facing', () => {
    const idleDown: SpriteAnimationDefinition = {
      action: 'idle',
      facing: 'down',
      provenance: 'authored',
      fps: 6,
      loop: true,
      frames: ['idle_down'],
    };
    const idleRight: SpriteAnimationDefinition = {
      ...idleDown,
      facing: 'right',
      frames: ['idle_right'],
    };
    const catalog = RuntimeArtCatalog.from({
      version: 1,
      sprites: [],
      actors: [{
        assetId: 'HERO-BLUE',
        anchor: { x: 0.5, y: 0 },
        animations: [idleDown, idleRight],
      }],
    });

    expect(catalog.getAnimationWithFallback('HERO-BLUE', 'attack', 'right')).toEqual(idleRight);
    expect(catalog.getAnimationWithFallback('HERO-BLUE', 'move', 'up')).toEqual(idleDown);
    expect(catalog.getAnimationWithFallback('MISSING', 'move', 'up')).toBeNull();
    expect(catalog.resolveAnimation('HERO-BLUE', 'idle', 'right')).toEqual({
      animation: idleRight,
      fallback: false,
      mirrored: false,
      provenance: 'authored',
    });
    expect(catalog.resolveAnimation('HERO-BLUE', 'attack', 'right')).toEqual({
      animation: idleRight,
      fallback: true,
      mirrored: false,
      provenance: 'authored',
    });
    expect(catalog.resolveAnimation('MISSING', 'move', 'up')).toBeNull();
  });

  it('mirrors an authored right-facing action for the left side before idle fallback', () => {
    const idleDown: SpriteAnimationDefinition = {
      action: 'idle', facing: 'down', provenance: 'authored', fps: 6, loop: true, frames: ['idle_down'],
    };
    const moveRight: SpriteAnimationDefinition = {
      action: 'move', facing: 'right', provenance: 'authored', fps: 8, loop: true, frames: ['move_right_00', 'move_right_01'],
    };
    const catalog = RuntimeArtCatalog.from({
      version: 1,
      sprites: [],
      actors: [{
        assetId: 'HERO-BLUE',
        anchor: { x: 0.5, y: 0 },
        animations: [idleDown, moveRight],
      }],
    });

    expect(catalog.resolveAnimation('HERO-BLUE', 'move', 'left')).toEqual({
      animation: moveRight,
      fallback: false,
      mirrored: true,
      provenance: 'authored',
    });
  });

  it('keeps an authored finite-frame action when the requested vertical facing is missing', () => {
    const idleDown: SpriteAnimationDefinition = {
      action: 'idle', facing: 'down', provenance: 'authored', fps: 6, loop: true, frames: ['idle_down'],
    };
    const moveRight: SpriteAnimationDefinition = {
      action: 'move', facing: 'right', provenance: 'authored', fps: 8, loop: true, frames: ['move_right_00', 'move_right_01'],
    };
    const catalog = RuntimeArtCatalog.from({
      version: 1,
      sprites: [],
      actors: [{
        assetId: 'MON-MELEE-001',
        anchor: { x: 0.5, y: 0 },
        animations: [idleDown, moveRight],
      }],
    });

    expect(catalog.resolveAnimation('MON-MELEE-001', 'move', 'down')).toEqual({
      animation: moveRight,
      fallback: true,
      mirrored: false,
      provenance: 'authored',
    });
  });

  it('indexes actor definitions and loaded frames without depending on Cocos types', () => {
    const move0 = { name: 'hero_blue_move_down_00' };
    const move1 = { name: 'hero_blue_move_down_01' };
    const catalog = RuntimeArtCatalog.from(validManifest(), [move0, move1]);

    expect(catalog.getActor('HERO-BLUE')).toEqual(validManifest().actors[0]);
    expect(catalog.getActor('MON-BOSS-001')).toBeNull();
    expect(catalog.getFrame('hero_blue_move_down_01')).toBe(move1);
    expect(catalog.getFrame('missing_frame')).toBeNull();
  });

  it('indexes ordered static sprite states and rejects duplicate or empty entries', () => {
    const manifest: RuntimeArtManifest = {
      ...validManifest(),
      sprites: [
        { assetId: 'RES-MATERIAL-001', frames: ['res_material_full', 'res_material_empty'] },
      ],
    };
    const full = { name: 'res_material_full' };
    const empty = { name: 'res_material_empty' };
    const catalog = RuntimeArtCatalog.from(manifest, [full, empty]);

    expect(catalog.getStaticFrame('RES-MATERIAL-001', 0)).toBe(full);
    expect(catalog.getStaticFrame('RES-MATERIAL-001', 1)).toBe(empty);
    expect(catalog.getStaticFrame('RES-MATERIAL-001', 2)).toBeNull();
    expect(catalog.getStaticFrame('missing', 0)).toBeNull();

    expect(validateRuntimeArtManifest({
      ...manifest,
      sprites: [
        ...manifest.sprites,
        { assetId: 'RES-MATERIAL-001', frames: [] },
      ],
    })).toEqual(expect.arrayContaining([
      'duplicate static sprite id: RES-MATERIAL-001',
      'empty static sprite frames: RES-MATERIAL-001',
    ]));
  });

  it('seeds the complete first production actor batch', () => {
    const manifest = productionManifest as RuntimeArtManifest;
    expect(validateRuntimeArtManifest(manifest)).toEqual([]);
    expect(manifest.sprites).toHaveLength(30);
    expect(manifest.actors.map((actor) => actor.assetId).sort()).toEqual([
      'HERO-AMBER',
      'HERO-BLUE',
      'HERO-RED',
      'HERO-VIOLET',
      'MON-BOSS-001',
      'MON-ELITE-001',
      'MON-MELEE-001',
      'MON-MELEE-002',
      'MON-MELEE-003',
      'MON-RANGED-001',
      'MON-SIEGE-001',
      'SQUAD-001',
      'SQUAD-002',
      'SQUAD-003',
      'SQUAD-004',
    ]);
  });

  it('locks declared hybrid animation contracts for every production actor', () => {
    const manifest = productionManifest as RuntimeArtManifest;
    const requirements: readonly ActorAnimationCoverageRequirement[] = manifest.actors.map((actor) => {
      const proceduralActions = actor.assetId.startsWith('HERO-')
        ? ['hurt', 'defeat', 'respawn', 'skill', 'retreatCharge', 'retreat'] as const
        : actor.assetId.startsWith('MON-')
          ? ['hurt', 'dissolve', 'retreat'] as const
          : ['hurt', 'skill', 'retreatCharge', 'retreat'] as const;
      return {
        assetId: actor.assetId,
        actions: [
          { action: 'idle', facings: ['down', 'right', 'up'], minimumFrames: 1 },
          { action: 'move', facings: ['down', 'right', 'up'], minimumFrames: 2 },
          { action: 'attack', facings: ['down', 'right', 'up'], minimumFrames: 2 },
          ...proceduralActions.map((action) => ({
            action,
            facings: ['down', 'right', 'up'] as const,
            minimumFrames: 1,
          })),
        ],
      };
    });

    expect(validateActorAnimationCoverage(manifest, requirements)).toEqual([]);
    expect(validateActorAnimationCoverage(manifest, [{
      assetId: 'MON-BOSS-001',
      actions: [{ action: 'quake', facings: ['down', 'right', 'up'], minimumFrames: 2 }],
    }])).toEqual([]);

    const hero = manifest.actors.find((actor) => actor.assetId === 'HERO-BLUE');
    expect(hero?.animations.find((animation) => animation.action === 'move' && animation.facing === 'right')?.provenance).toBe('authored');
    expect(hero?.animations.find((animation) => animation.action === 'move' && animation.facing === 'down')?.provenance).toBe('directionAlias');
    expect(hero?.animations.find((animation) => animation.action === 'skill' && animation.facing === 'down')?.provenance).toBe('procedural');
  });

  it('reports missing directions, actions, and insufficient key frames for release actors', () => {
    const requirements: readonly ActorAnimationCoverageRequirement[] = [{
      assetId: 'HERO-BLUE',
      actions: [
        { action: 'idle', facings: ['down'], minimumFrames: 2 },
        { action: 'attack', facings: ['down', 'right'], minimumFrames: 3 },
      ],
    }];

    const manifest: RuntimeArtManifest = {
      ...validManifest(),
      actors: [{
        ...validManifest().actors[0],
        animations: [{
          ...moveDown,
          action: 'attack',
          frames: ['attack_down_00', 'attack_down_01'],
        }],
      }],
    };

    expect(validateActorAnimationCoverage(manifest, requirements)).toEqual([
      'HERO-BLUE: insufficient frames for attack/down: expected >=3, received 2',
      'HERO-BLUE: missing animation attack/right',
      'HERO-BLUE: missing animation idle/down',
    ]);
  });
});
