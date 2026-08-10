import { describe, expect, it } from 'vitest';

import {
  heroAssetId,
  monsterAssetId,
  squadAssetId,
  squadSpriteDimensions,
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

  it('selects melee silhouettes deterministically and maps special archetypes directly', () => {
    expect(monsterAssetId({ id: 'monster-1', archetype: 'melee' })).toBe('MON-MELEE-002');
    expect(monsterAssetId({ id: 'monster-2', archetype: 'melee' })).toBe('MON-MELEE-003');
    expect(monsterAssetId({ id: 'monster-3', archetype: 'melee' })).toBe('MON-MELEE-001');
    expect(monsterAssetId({ id: 'wave-9-boss', archetype: 'boss' })).toBe('MON-BOSS-001');
    expect(monsterAssetId({ id: 'wave-9-siege', archetype: 'siege' })).toBe('MON-SIEGE-001');
  });
});
