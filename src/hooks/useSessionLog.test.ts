import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSessionLog } from './useSessionLog';
import { setStorageScope } from '../lib/storage';
import type { SessionEntry } from '../lib/storage';

const session: SessionEntry = {
  id: 'test-session',
  startedAt: '2026-12-13T10:00:00Z',
  endedAt: '2026-12-13T10:01:00Z',
  durationMinutes: 1,
  elapsedMs: 60_000,
  biome: 'meadow',
  status: 'completed',
};

describe('useSessionLog', () => {
  beforeEach(() => {
    localStorage.clear();
    setStorageScope(null);
  });

  it('starts with an empty journal', () => {
    const { result } = renderHook(() => useSessionLog());

    expect(result.current.items).toHaveLength(0);
    expect(result.current.stats.completed).toBe(0);
    expect(result.current.stats.totalFocusMs).toBe(0);
  });

  it('records a completed session', () => {
    const { result } = renderHook(() => useSessionLog());

    act(() => result.current.record(session));

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].status).toBe('completed');
    expect(result.current.stats.completed).toBe(1);
    expect(result.current.stats.totalFocusMs).toBe(60_000);
  });

  it('accumulates completed sessions and focus time', () => {
    const { result } = renderHook(() => useSessionLog());

    act(() => {
      result.current.record({ ...session, id: crypto.randomUUID() });
      result.current.record({ ...session, id: crypto.randomUUID() });
      result.current.record({ ...session, id: crypto.randomUUID() });
    });

    expect(result.current.items).toHaveLength(3);
    expect(result.current.stats.completed).toBe(3);
    expect(result.current.stats.totalFocusMs).toBe(180_000);
  });

  it('does not count aborted sessions as completed', () => {
    const { result } = renderHook(() => useSessionLog());

    act(() => result.current.record({
      ...session,
      status: 'aborted',
      elapsedMs: 15_000,
    }));

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].status).toBe('aborted');
    expect(result.current.stats.completed).toBe(0);
    expect(result.current.stats.totalFocusMs).toBe(0);
  });

  it('restores saved sessions after remounting', () => {
    const first = renderHook(() => useSessionLog());

    act(() => first.result.current.record(session));

    first.unmount();

    const second = renderHook(() => useSessionLog());

    expect(second.result.current.items).toHaveLength(1);
    expect(second.result.current.stats.completed).toBe(1);
  });

  it('keeps only 20 recent entries without losing statistics', () => {
    const { result } = renderHook(() => useSessionLog());

    act(() => {
      for (let i = 0; i < 25; i++) {
        result.current.record({ ...session, id: crypto.randomUUID() });
      }
    });

    expect(result.current.items).toHaveLength(20);
    expect(result.current.stats.completed).toBe(25);
    expect(result.current.stats.totalFocusMs).toBe(1_500_000);
  });

  it('clears journal and statistics', () => {
    const { result } = renderHook(() => useSessionLog());

    act(() => result.current.record(session));
    act(() => result.current.clear());

    expect(result.current.items).toHaveLength(0);
    expect(result.current.stats.completed).toBe(0);
    expect(result.current.stats.totalFocusMs).toBe(0);
  });
});
