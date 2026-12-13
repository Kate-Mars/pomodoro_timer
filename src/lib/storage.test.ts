import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clampDurationMinutes,
  clampProgress,
  clampVolume,
  DEFAULT_STATE,
  loadState,
  saveState,
  setStorageScope,
  STORAGE_KEY,
} from './storage';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    setStorageScope(null);
  });

  afterEach(() => {
    setStorageScope(null);
  });

  it('accepts a valid timer duration', () => {
    expect(clampDurationMinutes(25)).toBe(25);
  });

  it('limits duration to at least one minute', () => {
    expect(clampDurationMinutes(0)).toBe(1);
    expect(clampDurationMinutes(-10)).toBe(1);
  });

  it('limits duration to 180 minutes', () => {
    expect(clampDurationMinutes(181)).toBe(180);
    expect(clampDurationMinutes(500)).toBe(180);
  });

  it('rounds fractional durations', () => {
    expect(clampDurationMinutes(25.7)).toBe(26);
  });

  it('uses the default duration for invalid values', () => {
    expect(clampDurationMinutes(NaN)).toBe(25);
    expect(clampDurationMinutes(Infinity)).toBe(25);
  });

  it('keeps island progress between zero and one', () => {
    expect(clampProgress(-1)).toBe(0);
    expect(clampProgress(2)).toBe(1);
    expect(clampProgress(0.5)).toBe(0.5);
    expect(clampProgress(NaN)).toBe(0);
  });

  it('keeps audio volume within valid limits', () => {
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume(2)).toBe(1);
    expect(clampVolume(NaN)).toBe(0.7);
  });

  it('returns default state when storage is empty', () => {
    expect(loadState().state).toEqual(DEFAULT_STATE);
  });

  it('saves and restores island progress', () => {
    const state = {
      ...DEFAULT_STATE,
      island: {
        progress: 1,
        completedAt: '2026-12-13T10:01:00Z',
      },
    };

    expect(saveState(state)).toBe(true);
    expect(loadState().state).toEqual(state);
  });

  it('recovers from corrupted JSON', () => {
    localStorage.setItem(STORAGE_KEY, 'invalid-json');

    expect(loadState().state).toEqual(DEFAULT_STATE);
  });

  it('keeps local progress separate between users', () => {
    setStorageScope('user-a', false);

    saveState({
      ...DEFAULT_STATE,
      island: {
        progress: 1,
        completedAt: '2026-12-13T10:01:00Z',
      },
    });

    setStorageScope('user-b', false);

    expect(loadState().state.island.progress).toBe(0);

    setStorageScope('user-a', false);

    expect(loadState().state.island.progress).toBe(1);
  });
});
