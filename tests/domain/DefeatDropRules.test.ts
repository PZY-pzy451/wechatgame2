import { describe, expect, it } from 'vitest';

import {
  canCollectDefeatDrop,
  createDefeatDropLifecycle,
  defeatDropPhase,
  defeatDropTimeRemaining,
} from '../../assets/scripts/domain/DefeatDropRules';

describe('defeat drop lifecycle', () => {
  it('reserves the drop briefly for the victor, then opens it to every living team', () => {
    const drop = createDefeatDropLifecycle(10, 'red', 'blue');

    expect(drop).toEqual({
      droppedByTeamId: 'red',
      pickupPriorityTeamId: 'blue',
      pickupPriorityUntil: 11.5,
      expiresAt: 22,
    });
    expect(defeatDropPhase(drop, 10.5)).toBe('priority');
    expect(canCollectDefeatDrop(drop, 'blue', 10.5)).toBe(true);
    expect(canCollectDefeatDrop(drop, 'violet', 10.5)).toBe(false);
    expect(defeatDropPhase(drop, 11.5)).toBe('open');
    expect(canCollectDefeatDrop(drop, 'violet', 11.5)).toBe(true);
  });

  it('expires deterministically and allows immediate contest when no victor exists', () => {
    const monsterDrop = createDefeatDropLifecycle(4, 'amber', null);

    expect(defeatDropPhase(monsterDrop, 4)).toBe('open');
    expect(canCollectDefeatDrop(monsterDrop, 'red', 4)).toBe(true);
    expect(defeatDropTimeRemaining(monsterDrop, 15.25)).toBeCloseTo(0.75);
    expect(defeatDropPhase(monsterDrop, 16)).toBe('expired');
    expect(canCollectDefeatDrop(monsterDrop, 'red', 16)).toBe(false);
    expect(defeatDropTimeRemaining(monsterDrop, 17)).toBe(0);
  });
});
