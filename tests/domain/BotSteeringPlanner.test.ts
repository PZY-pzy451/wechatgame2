import { describe, expect, it } from 'vitest';

import {
  botArrivalRadius,
  planBotSteeringInput,
  shouldLockCombatFacing,
} from '../../assets/scripts/domain/BotSteeringPlanner';

describe('planBotSteeringInput', () => {
  it('holds inside the arrival circle instead of crossing and reversing next frame', () => {
    expect(planBotSteeringInput({
      position: { x: 0, y: 0 },
      target: { x: 20, y: 0 },
      previousInput: { x: 1, y: 0 },
      arrivalRadius: 30,
      slowdownRadius: 70,
      deltaSeconds: 0.1,
    })).toEqual({ x: 0, y: 0 });
  });

  it('slows continuously across the approach band', () => {
    const input = planBotSteeringInput({
      position: { x: 0, y: 0 },
      target: { x: 50, y: 0 },
      previousInput: { x: 0, y: 0 },
      arrivalRadius: 30,
      slowdownRadius: 70,
      deltaSeconds: 0.1,
    });

    expect(input.x).toBeCloseTo(0.5);
    expect(input.y).toBe(0);
  });

  it('limits acceleration so a new goal cannot flip direction in one frame', () => {
    const input = planBotSteeringInput({
      position: { x: 0, y: 0 },
      target: { x: 100, y: 0 },
      previousInput: { x: -1, y: 0 },
      arrivalRadius: 30,
      slowdownRadius: 70,
      deltaSeconds: 0.1,
    });

    expect(input.x).toBeCloseTo(-0.45);
  });
});

describe('Bot steering intent rules', () => {
  it('uses readable intent-specific arrival radii', () => {
    expect(botArrivalRadius('collect')).toBe(30);
    expect(botArrivalRadius('returnHome')).toBe(52);
    expect(botArrivalRadius('defend')).toBe(52);
    expect(botArrivalRadius('raid')).toBe(76);
    expect(botArrivalRadius('raid', 'center-objective')).toBe(46);
  });

  it('locks combat facing only while a contact action owns the actor', () => {
    expect(shouldLockCombatFacing('attack', 3, 3.4)).toBe(true);
    expect(shouldLockCombatFacing('skill', 3, 3.4)).toBe(true);
    expect(shouldLockCombatFacing('hurt', 3, 3.4)).toBe(true);
    expect(shouldLockCombatFacing('move', 3, 3.4)).toBe(false);
    expect(shouldLockCombatFacing('attack', 3.4, 3.4)).toBe(false);
  });
});
