import { describe, expect, it } from 'vitest';

import {
  AutoInteractSensor,
  type InteractableCandidate,
} from '../../assets/scripts/interaction/AutoInteractSensor';
import { createDepositCandidate } from '../../assets/scripts/interaction/DepositZone';
import { createResourceCandidate } from '../../assets/scripts/interaction/ResourceNode';

const candidate = (
  id: string,
  kind: InteractableCandidate['kind'],
  distance: number,
  inRange = true,
): InteractableCandidate => ({ id, kind, distance, inRange, enabled: true });

describe('AutoInteractSensor', () => {
  it('selects own deposit before combat, building, and resources', () => {
    const sensor = new AutoInteractSensor();
    sensor.setCandidates([
      candidate('normal', 'normalResource', 2),
      candidate('rare', 'rareResource', 4),
      candidate('site', 'buildSite', 5),
      candidate('enemy', 'combatLock', 6),
      candidate('home', 'ownDeposit', 9),
    ]);

    expect(sensor.getActive()?.id).toBe('home');
  });

  it('uses combat lock before a closer build site', () => {
    const sensor = new AutoInteractSensor();
    sensor.setCandidates([
      candidate('site', 'buildSite', 2),
      candidate('enemy', 'combatLock', 8),
    ]);

    expect(sensor.getActive()?.id).toBe('enemy');
  });

  it('uses distance as the tie-breaker within one priority', () => {
    const sensor = new AutoInteractSensor();
    sensor.setCandidates([
      candidate('far-material', 'normalResource', 30),
      candidate('near-material', 'normalResource', 12),
    ]);

    expect(sensor.getActive()?.id).toBe('near-material');
  });

  it('starts and stops automatically as candidates enter and leave range', () => {
    const sensor = new AutoInteractSensor();
    sensor.setCandidates([candidate('material', 'normalResource', 12, false)]);
    expect(sensor.getActive()).toBeNull();

    sensor.setCandidates([candidate('material', 'normalResource', 12, true)]);
    expect(sensor.getActive()?.id).toBe('material');

    sensor.setCandidates([]);
    expect(sensor.getActive()).toBeNull();
  });

  it('ignores disabled candidates even when their priority is highest', () => {
    const sensor = new AutoInteractSensor();
    sensor.setCandidates([
      { ...candidate('home', 'ownDeposit', 1), enabled: false },
      candidate('rare', 'rareResource', 3),
    ]);

    expect(sensor.getActive()?.id).toBe('rare');
  });

  it('maps rare and depleted resource nodes into honest candidates', () => {
    expect(
      createResourceCandidate(
        { id: 'rare-soul', resource: 'soul', rarity: 'rare', remaining: 10 },
        18,
        true,
      ),
    ).toMatchObject({ kind: 'rareResource', enabled: true });
    expect(
      createResourceCandidate(
        { id: 'empty', resource: 'material', rarity: 'normal', remaining: 0 },
        3,
        true,
      ),
    ).toMatchObject({ kind: 'normalResource', enabled: false });
  });

  it('only exposes a base deposit to its owner', () => {
    const zone = { id: 'blue-store', ownerId: 'blue' };
    expect(createDepositCandidate(zone, 'blue', 10, true).enabled).toBe(true);
    expect(createDepositCandidate(zone, 'red', 10, true).enabled).toBe(false);
  });
});
