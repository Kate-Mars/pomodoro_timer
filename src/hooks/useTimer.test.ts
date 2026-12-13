import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTimer } from './useTimer';

describe('useTimer', () => {
  const duration = 60_000;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('initializes with the correct duration', () => {
    const { result } = renderHook(() => useTimer(duration, vi.fn()));

    expect(result.current.status).toBe('idle');
    expect(result.current.remainingMs).toBe(duration);
  });

  it('starts the countdown', () => {
    const { result } = renderHook(() => useTimer(duration, vi.fn()));

    act(() => result.current.start());

    expect(result.current.status).toBe('running');

    act(() => vi.advanceTimersByTime(5000));

    expect(result.current.remainingMs).toBe(55_000);
  });

  it('completes the session when time runs out', () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() => useTimer(duration, onComplete));

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(duration));

    expect(result.current.status).toBe('completed');
    expect(result.current.remainingMs).toBe(0);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('pauses the countdown', () => {
    const { result } = renderHook(() => useTimer(duration, vi.fn()));

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(10_000));
    act(() => result.current.pause());

    expect(result.current.status).toBe('paused');

    const remaining = result.current.remainingMs;

    act(() => vi.advanceTimersByTime(20_000));

    expect(result.current.remainingMs).toBe(remaining);
  });

  it('resumes from the remaining time', () => {
    const { result } = renderHook(() => useTimer(duration, vi.fn()));

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(10_000));
    act(() => result.current.pause());
    act(() => vi.advanceTimersByTime(20_000));
    act(() => result.current.resume());
    act(() => vi.advanceTimersByTime(5000));

    expect(result.current.status).toBe('running');
    expect(result.current.remainingMs).toBe(45_000);
  });

  it('resets the timer without completing the session', () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() => useTimer(duration, onComplete));

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(10_000));
    act(() => result.current.reset());
    act(() => vi.advanceTimersByTime(duration));

    expect(result.current.status).toBe('idle');
    expect(result.current.remainingMs).toBe(duration);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('supports resetting with a new duration', () => {
    const { result } = renderHook(() => useTimer(duration, vi.fn()));

    act(() => result.current.reset(120_000));

    expect(result.current.status).toBe('idle');
    expect(result.current.remainingMs).toBe(120_000);
  });

  it('does not complete the same session twice', () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() => useTimer(duration, onComplete));

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(duration));
    act(() => vi.advanceTimersByTime(duration));

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('never returns negative remaining time', () => {
    const { result } = renderHook(() => useTimer(duration, vi.fn()));

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(duration + 10_000));

    expect(result.current.remainingMs).toBe(0);
    expect(result.current.status).toBe('completed');
  });

  it('does not complete a paused session', () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() => useTimer(duration, onComplete));

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(30_000));
    act(() => result.current.pause());
    act(() => vi.advanceTimersByTime(duration));

    expect(result.current.status).toBe('paused');
    expect(result.current.remainingMs).toBe(30_000);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
