import { describe, expect, it } from 'vitest';

import {
  getTeamIslandProgress,
  TEAM_ISLAND_THRESHOLDS,
} from './teamIsland';

import {
  PIECE_ORDER,
  visiblePieceIds,
} from './world';

describe('team island progress', () => {
  it('starts with an empty island', () => {
    const result = getTeamIslandProgress(0);

    expect(result.unlocked).toBe(0);
    expect(result.progress).toBe(0);
    expect(result.remainingXp).toBe(500);
    expect(result.nextId).toBe('grove');
  });

  it('does not unlock the first building early', () => {
    expect(
      getTeamIslandProgress(499).unlocked,
    ).toBe(0);
  });

  it('unlocks the grove at 500 XP', () => {
    const result = getTeamIslandProgress(500);

    expect(result.unlocked).toBe(1);
    expect(result.nextId).toBe('foundation');
    expect(result.remainingXp).toBe(500);
  });

  it('unlocks the foundation at 1000 XP', () => {
    expect(
      getTeamIslandProgress(1000).unlocked,
    ).toBe(2);
  });

  it('calculates progress towards the next building', () => {
    const result = getTeamIslandProgress(750);

    expect(result.nextPercent).toBe(50);
    expect(result.remainingXp).toBe(250);
  });

  it('completes all buildings at 15000 XP', () => {
    const result = getTeamIslandProgress(15000);

    expect(result.completed).toBe(true);
    expect(result.percent).toBe(100);
    expect(result.progress).toBe(1);
    expect(result.nextId).toBeNull();
  });

  it('does not exceed maximum construction progress', () => {
    const result = getTeamIslandProgress(50000);

    expect(result.percent).toBe(100);
    expect(result.unlocked).toBe(PIECE_ORDER.length);
  });

  it('handles negative XP', () => {
    expect(
      getTeamIslandProgress(-100).unlocked,
    ).toBe(0);
  });

  it('handles invalid XP', () => {
    expect(
      getTeamIslandProgress(NaN).progress,
    ).toBe(0);

    expect(
      getTeamIslandProgress(Infinity).progress,
    ).toBe(0);
  });

  it('unlocks decoration stages', () => {
    expect(getTeamIslandProgress(0).stage).toBe(0);
    expect(getTeamIslandProgress(2000).stage).toBe(1);
    expect(getTeamIslandProgress(6000).stage).toBe(2);
    expect(getTeamIslandProgress(12000).stage).toBe(3);
  });

  it('defines a threshold for every building', () => {
    expect(TEAM_ISLAND_THRESHOLDS).toHaveLength(
      PIECE_ORDER.length,
    );
  });

  it.each(TEAM_ISLAND_THRESHOLDS)(
    'matches voxel construction at %i XP',
    (xp) => {
      const result = getTeamIslandProgress(xp);

      expect(
        visiblePieceIds(result.progress),
      ).toHaveLength(result.unlocked);
    },
  );
});
