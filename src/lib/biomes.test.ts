import { describe, expect, it } from 'vitest';
import {
  biomeStage,
  effectiveWeather,
  isUnlocked,
  unlockedBiomes,
  nextUnlock,
  isBiomeId,
} from './biomes';

describe('biome progression', () => {
  it('provides three initially unlocked biomes', () => {
    expect(unlockedBiomes(0)).toEqual([
      'meadow', 'desert', 'snow',
    ]);
  });

  it('unlocks cherry biome after the first session', () => {
    expect(isUnlocked('cherry', 0)).toBe(false);
    expect(isUnlocked('cherry', 1)).toBe(true);
  });

  it('unlocks forest biome after three sessions', () => {
    expect(isUnlocked('forest', 2)).toBe(false);
    expect(isUnlocked('forest', 3)).toBe(true);
  });

  it('unlocks autumn biome after five sessions', () => {
    expect(isUnlocked('autumn', 4)).toBe(false);
    expect(isUnlocked('autumn', 5)).toBe(true);
  });

  it('unlocks tropical biome after eight sessions', () => {
    expect(isUnlocked('tropical', 7)).toBe(false);
    expect(isUnlocked('tropical', 8)).toBe(true);
  });

  it('unlocks mushroom biome after twelve sessions', () => {
    expect(isUnlocked('mushroom', 11)).toBe(false);
    expect(isUnlocked('mushroom', 12)).toBe(true);
  });

  it('unlocks all eight biomes after twelve sessions', () => {
    expect(unlockedBiomes(12)).toHaveLength(8);
  });

  it('calculates the next biome unlock', () => {
    expect(nextUnlock(1)?.biome.id).toBe('forest');
    expect(nextUnlock(1)?.left).toBe(2);
  });

  it('returns no next unlock when all biomes are available', () => {
    expect(nextUnlock(12)).toBeNull();
  });

  it('calculates island development stages', () => {
    expect(biomeStage(0)).toBe(0);
    expect(biomeStage(1)).toBe(1);
    expect(biomeStage(2)).toBe(1);
    expect(biomeStage(3)).toBe(2);
    expect(biomeStage(5)).toBe(2);
    expect(biomeStage(6)).toBe(3);
  });

  it('rejects unknown biome identifiers', () => {
    expect(isBiomeId('meadow')).toBe(true);
    expect(isBiomeId('unknown')).toBe(false);
    expect(isBiomeId(null)).toBe(false);
  });

  it('falls back to clear weather when unsupported', () => {
    expect(effectiveWeather('desert', 'snow')).toBe('clear');
    expect(effectiveWeather('snow', 'snow')).toBe('snow');
  });
});
