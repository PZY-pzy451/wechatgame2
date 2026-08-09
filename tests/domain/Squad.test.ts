import { describe, expect, it, vi } from 'vitest';

import {
  Squad,
  VisualMemberPool,
  visualMemberCountForArmyLevel,
} from '../../assets/scripts/army/Squad';
import { createFormationAnchors } from '../../assets/scripts/army/SquadFormation';

describe('visualMemberCountForArmyLevel', () => {
  it.each([
    [0, 2],
    [1, 6],
    [2, 6],
    [3, 12],
    [4, 12],
    [5, 20],
  ])('maps army level %i to the %i-member presentation tier', (level, expected) => {
    expect(visualMemberCountForArmyLevel(level)).toBe(expected);
  });

  it('rejects levels outside the MVP growth range', () => {
    expect(() => visualMemberCountForArmyLevel(-1)).toThrow(RangeError);
    expect(() => visualMemberCountForArmyLevel(6)).toThrow(RangeError);
  });
});

describe('createFormationAnchors', () => {
  it('creates stable, centered rows behind the squad leader', () => {
    expect(createFormationAnchors(6, 20)).toEqual([
      { x: -10, y: -20 },
      { x: 10, y: -20 },
      { x: -20, y: -40 },
      { x: 0, y: -40 },
      { x: 20, y: -40 },
      { x: 0, y: -60 },
    ]);
  });

  it('never creates more than the 20 visual-member budget', () => {
    expect(createFormationAnchors(200)).toHaveLength(20);
  });
});

describe('VisualMemberPool', () => {
  it('reuses released presentation members across growth changes', () => {
    let nextId = 0;
    const factory = vi.fn(() => ({ id: nextId++ }));
    const pool = new VisualMemberPool(factory);

    pool.sync(20);
    expect(pool.createdCount).toBe(20);
    pool.sync(2);
    pool.sync(20);

    expect(factory).toHaveBeenCalledTimes(20);
    expect(pool.activeMembers).toHaveLength(20);
    expect(pool.inactiveCount).toBe(0);
  });
});

describe('Squad', () => {
  it('keeps one aggregate combat state while scaling only its visual members', () => {
    const pool = new VisualMemberPool(() => ({ visible: true }));
    const squad = new Squad(
      { health: 120, damage: 18, attackIntervalSeconds: 0.8, attackRange: 90 },
      pool,
    );

    squad.setArmyLevel(5);

    expect(squad.combat).toEqual({
      health: 120,
      damage: 18,
      attackIntervalSeconds: 0.8,
      attackRange: 90,
    });
    expect(squad.decisionAgentCount).toBe(1);
    expect(squad.visualMembers).toHaveLength(20);
  });
});
