import { describe, expect, it } from 'vitest';

import {
  heroAssetId,
  monsterAssetId,
  squadAssetId,
  squadMemberAssetId,
  squadSpriteDimensions,
  squadTintChannels,
} from '../../assets/scripts/presentation/art/ActorAssetMapping';

describe('actor asset mapping', () => {
  it('maps faction heroes and formation growth to stable production ids', () => {
    expect(heroAssetId('blue')).toBe('HERO-BLUE');
    expect(heroAssetId('violet')).toBe('HERO-VIOLET');
    expect(squadAssetId(2)).toBe('SQUAD-001');
    expect(squadAssetId(6)).toBe('SQUAD-002');
    expect(squadAssetId(12)).toBe('SQUAD-003');
    expect(squadAssetId(20)).toBe('SQUAD-004');
  });

  it('grows squad silhouettes by tier without letting scale replace formation growth', () => {
    expect(squadSpriteDimensions(2)).toEqual({ width: 28, height: 34 });
    expect(squadSpriteDimensions(6)).toEqual({ width: 32, height: 40 });
    expect(squadSpriteDimensions(12)).toEqual({ width: 36, height: 44 });
    expect(squadSpriteDimensions(20)).toEqual({ width: 38, height: 52 });
  });

  it('mixes stable combat roles into mature formations instead of cloning one banner bearer', () => {
    expect(Array.from({ length: 3 }, (_, index) => squadMemberAssetId(3, index)))
      .toEqual(['SQUAD-001', 'SQUAD-001', 'SQUAD-001']);

    const matureFormation = Array.from({ length: 20 }, (_, index) => squadMemberAssetId(20, index));
    expect(matureFormation[0]).toBe('SQUAD-004');
    expect(new Set(matureFormation)).toEqual(new Set([
      'SQUAD-001',
      'SQUAD-002',
      'SQUAD-003',
      'SQUAD-004',
    ]));
    expect(matureFormation.filter((assetId) => assetId === 'SQUAD-004')).toHaveLength(1);
  });

  it('selects melee silhouettes deterministically and maps special archetypes directly', () => {
    expect(monsterAssetId({ id: 'monster-1', archetype: 'melee' })).toBe('MON-MELEE-002');
    expect(monsterAssetId({ id: 'monster-2', archetype: 'melee' })).toBe('MON-MELEE-003');
    expect(monsterAssetId({ id: 'monster-3', archetype: 'melee' })).toBe('MON-MELEE-001');
    expect(monsterAssetId({ id: 'wave-9-boss', archetype: 'boss' })).toBe('MON-BOSS-001');
    expect(monsterAssetId({ id: 'wave-9-siege', archetype: 'siege' })).toBe('MON-SIEGE-001');
  });

  it('uses bright faction multipliers so late-game formations retain internal detail', () => {
    expect(squadTintChannels('blue')).toEqual({ r: 174, g: 224, b: 255 });
    expect(squadTintChannels('red')).toEqual({ r: 255, g: 190, b: 178 });
    expect(squadTintChannels('amber')).toEqual({ r: 255, g: 226, b: 166 });
    expect(squadTintChannels('violet')).toEqual({ r: 228, g: 190, b: 255 });
    for (const teamId of ['blue', 'red', 'amber', 'violet'] as const) {
      expect(Math.min(...Object.values(squadTintChannels(teamId)))).toBeGreaterThanOrEqual(160);
    }
  });
});
