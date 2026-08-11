import { readFile, writeFile } from 'node:fs/promises';

const manifestPath = new URL('../../assets/art/runtime/manifests/art-manifest.json', import.meta.url);
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

const FACINGS = ['down', 'right', 'up'];
const HERO_ACTIONS = ['hurt', 'defeat', 'respawn', 'skill', 'retreatCharge', 'retreat'];
const MONSTER_ACTIONS = ['hurt', 'dissolve', 'retreat'];
const SQUAD_ACTIONS = ['hurt', 'skill', 'retreatCharge', 'retreat'];
const ACTION_SETTINGS = {
  idle: { fps: 4, loop: true },
  move: { fps: 8, loop: true },
  attack: { fps: 7, loop: false },
  hurt: { fps: 8, loop: false },
  defeat: { fps: 6, loop: false },
  respawn: { fps: 6, loop: false },
  dissolve: { fps: 6, loop: false },
  skill: { fps: 8, loop: false },
  retreatCharge: { fps: 6, loop: false },
  retreat: { fps: 8, loop: true },
  quake: { fps: 7, loop: false },
};

for (const actor of manifest.actors) {
  const find = (action, facing) => actor.animations.find(
    (animation) => animation.action === action && animation.facing === facing,
  );
  const idleDown = find('idle', 'down');
  const moveRight = find('move', 'right');
  const attackRight = find('attack', 'right');
  if (idleDown === undefined || moveRight === undefined || attackRight === undefined) {
    throw new Error(`${actor.assetId}: missing source animation for procedural expansion`);
  }

  const ensure = (action, facing, source) => {
    if (find(action, facing) !== undefined) return;
    const settings = ACTION_SETTINGS[action];
    actor.animations.push({
      action,
      facing,
      provenance: 'procedural',
      fps: settings.fps,
      loop: settings.loop,
      frames: [...source.frames],
    });
  };

  for (const facing of FACINGS) {
    ensure('idle', facing, find('idle', facing) ?? idleDown);
    ensure('move', facing, moveRight);
    ensure('attack', facing, attackRight);
  }

  const proceduralActions = actor.assetId.startsWith('HERO-')
    ? HERO_ACTIONS
    : actor.assetId.startsWith('MON-')
      ? MONSTER_ACTIONS
      : SQUAD_ACTIONS;
  for (const action of proceduralActions) {
    for (const facing of FACINGS) {
      ensure(action, facing, find('idle', facing) ?? idleDown);
    }
  }

  if (actor.assetId === 'MON-BOSS-001') {
    const quakeRight = find('quake', 'right');
    if (quakeRight === undefined) throw new Error('MON-BOSS-001: missing authored quake/right');
    for (const facing of FACINGS) ensure('quake', facing, quakeRight);
  }

  for (const animation of actor.animations) {
    const actionToken = animation.action.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
    const actionMarker = `_${actionToken}_`;
    const facingMarker = `_${animation.facing}_`;
    const matchesAction = animation.frames.every((frame) => frame.includes(actionMarker));
    const matchesFacing = animation.frames.every((frame) => frame.includes(facingMarker));
    animation.provenance = matchesAction && matchesFacing
      ? 'authored'
      : matchesAction
        ? 'directionAlias'
        : 'procedural';
  }
}

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
