import { describe, expect, it, vi } from 'vitest';

import {
  Squad,
  VisualMemberPool,
  visualMemberCountForArmyLevel,
} from '../../assets/scripts/army/Squad';
import {
  createFormationAnchors,
  createReadableFormationAnchors,
  positionActorOutsideHome,
  positionFormationOutsideHome,
} from '../../assets/scripts/army/SquadFormation';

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

describe('createReadableFormationAnchors', () => {
  it('keeps six soldiers as individually readable rows around the leader', () => {
    expect(createReadableFormationAnchors(6)).toEqual([
      { x: -16, y: -26 },
      { x: 16, y: -26 },
      { x: -32, y: -52 },
      { x: 0, y: -52 },
      { x: 32, y: -52 },
      { x: 0, y: -78 },
    ]);
  });

  it('keeps the 20-soldier late-game formation broad without exceeding the sprite budget', () => {
    const anchors = createReadableFormationAnchors(20);

    expect(anchors).toHaveLength(20);
    expect(Math.min(...anchors.map(({ x }) => x))).toBe(-80);
    expect(Math.max(...anchors.map(({ x }) => x))).toBe(80);
    expect(Math.min(...anchors.map(({ y }) => y))).toBe(-130);
    for (let left = 0; left < anchors.length; left += 1) {
      for (let right = left + 1; right < anchors.length; right += 1) {
        const dx = anchors[left].x - anchors[right].x;
        const dy = anchors[left].y - anchors[right].y;
        expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(26);
      }
    }
  });

  it('shifts a home-side formation outward so soldiers do not merge with the core', () => {
    const home = { x: -445, y: -135 };
    const leader = { x: -372.6, y: -113 };
    const positions = positionFormationOutsideHome(
      leader,
      home,
      createReadableFormationAnchors(2),
      84,
    );

    expect(positions).toHaveLength(2);
    for (const position of positions) {
      expect(Math.hypot(position.x - home.x, position.y - home.y)).toBeGreaterThanOrEqual(84);
    }
    expect(positions.reduce((sum, position) => sum + position.x, 0) / positions.length).toBeGreaterThan(leader.x);
  });

  it('places a hero standing on the core at a presentation-only safe point toward the arena', () => {
    const home = { x: -445, y: -135 };
    const visual = positionActorOutsideHome(home, home, 76);

    expect(Math.hypot(visual.x - home.x, visual.y - home.y)).toBeCloseTo(76, 6);
    expect(visual.x).toBeGreaterThan(home.x);
    expect(visual.y).toBeGreaterThan(home.y);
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
