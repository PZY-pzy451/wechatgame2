import { describe, expect, it } from 'vitest';

import { planMonsterCombatCue } from '../../assets/scripts/domain/CombatCuePlanner';

const source = { x: -80, y: 30 };
const target = { x: 60, y: -20 };

describe('planMonsterCombatCue', () => {
  it.each([
    ['melee', 'slash', 4],
    ['ranged', 'arc', 3],
    ['siege', 'ram', 8],
    ['elite', 'chevron', 6],
    ['boss', 'crown', 9],
  ] as const)('gives %s a distinct trajectory shape', (archetype, shape, lineWidth) => {
    const cue = planMonsterCombatCue({
      archetype,
      actionState: 'attack',
      elapsedSeconds: 0.3,
      source,
      target,
      targetKind: 'core',
      reducedMotion: false,
      lowQuality: false,
    });

    expect(cue).not.toBeNull();
    expect(cue).toMatchObject({ shape, lineWidth, phase: 'travel', source, target });
  });

  it('uses a two-ring quake vocabulary for a boss area attack', () => {
    const cue = planMonsterCombatCue({
      archetype: 'boss',
      actionState: 'quake',
      elapsedSeconds: 0.95,
      source,
      target,
      targetKind: 'core',
      reducedMotion: false,
      lowQuality: false,
    });

    expect(cue).toMatchObject({
      shape: 'quake',
      phase: 'impact',
      ringCount: 2,
      impactRadius: 52,
      targetEmphasis: 'core-diamond',
    });
  });

  it('moves from anticipation to travel to impact without changing attribution', () => {
    const times = [0.1, 0.3, 0.55];
    const cues = times.map((elapsedSeconds) => planMonsterCombatCue({
      archetype: 'ranged',
      actionState: 'attack',
      elapsedSeconds,
      source,
      target,
      targetKind: 'hero',
      reducedMotion: false,
      lowQuality: false,
    }));

    expect(cues.map((cue) => cue?.phase)).toEqual(['anticipation', 'travel', 'impact']);
    expect(cues.every((cue) => cue?.source === source && cue.target === target)).toBe(true);
  });

  it('returns no cue for locomotion or an expired attack', () => {
    expect(planMonsterCombatCue({
      archetype: 'melee', actionState: 'move', elapsedSeconds: 0.1,
      source, target, targetKind: 'hero', reducedMotion: false, lowQuality: false,
    })).toBeNull();
    expect(planMonsterCombatCue({
      archetype: 'ranged', actionState: 'attack', elapsedSeconds: 1,
      source, target, targetKind: 'hero', reducedMotion: false, lowQuality: false,
    })).toBeNull();
  });
});
