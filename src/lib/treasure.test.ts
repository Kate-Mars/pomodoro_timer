import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc } = vi.hoisted(() => ({
  rpc: vi.fn(),
}));

vi.mock('./supabase', () => ({
  supabase: { rpc },
}));

import {
  TREASURE_ISLANDS,
  EMPTY_TREASURE,
  openChest,
  buyIsland,
  selectIsland,
} from './treasure';

describe('treasure economy API', () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it('initializes an empty wallet', () => {
    expect(EMPTY_TREASURE.coins).toBe(0);
    expect(EMPTY_TREASURE.chests).toEqual([]);
    expect(EMPTY_TREASURE.purchased).toEqual([]);
    expect(EMPTY_TREASURE.selectedIsland).toBeNull();
  });

  it('provides three unique exclusive islands', () => {
    expect(TREASURE_ISLANDS).toHaveLength(3);

    const ids = TREASURE_ISLANDS.map((island) => island.id);

    expect(new Set(ids).size).toBe(3);
  });

  it('uses the correct island prices', () => {
    expect(TREASURE_ISLANDS.map((island) => island.price))
      .toEqual([30, 100, 200]);
  });

  it('opens a chest through the server RPC', async () => {
    rpc.mockResolvedValue({ data: 30, error: null });

    await expect(openChest('session-1')).resolves.toBe(30);

    expect(rpc).toHaveBeenCalledWith(
      'open_treasure_chest',
      { p_session: 'session-1' },
    );
  });

  it('handles an already opened chest', async () => {
    rpc.mockResolvedValue({ data: 0, error: null });

    await expect(openChest('session-1')).resolves.toBe(0);
  });

  it('purchases an island through the server RPC', async () => {
    rpc.mockResolvedValue({ data: true, error: null });

    await expect(buyIsland('crystal')).resolves.toBe(true);

    expect(rpc).toHaveBeenCalledWith(
      'buy_treasure_island',
      { p_island: 'crystal' },
    );
  });

  it('handles insufficient funds', async () => {
    rpc.mockResolvedValue({ data: false, error: null });

    await expect(buyIsland('golden')).resolves.toBe(false);
  });

  it('selects a purchased island', async () => {
    rpc.mockResolvedValue({ data: true, error: null });

    await expect(selectIsland('crystal')).resolves.toBe(true);

    expect(rpc).toHaveBeenCalledWith(
      'select_treasure_island',
      { p_island: 'crystal' },
    );
  });

  it('handles selection of an unowned island', async () => {
    rpc.mockResolvedValue({ data: false, error: null });

    await expect(selectIsland('moon')).resolves.toBe(false);
  });

  it('restores the default appearance', async () => {
    rpc.mockResolvedValue({ data: true, error: null });

    await expect(selectIsland(null)).resolves.toBe(true);

    expect(rpc).toHaveBeenCalledWith(
      'select_treasure_island',
      { p_island: null },
    );
  });

  it('propagates chest opening errors', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: new Error('Network error'),
    });

    await expect(openChest('session-1'))
      .rejects.toThrow('Network error');
  });

  it('propagates purchase errors', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: new Error('Purchase failed'),
    });

    await expect(buyIsland('crystal'))
      .rejects.toThrow('Purchase failed');
  });

  it('propagates selection errors', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: new Error('Selection failed'),
    });

    await expect(selectIsland('crystal'))
      .rejects.toThrow('Selection failed');
  });
});
