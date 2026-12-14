import { supabase } from './supabase';

export type TreasureIslandId = 'crystal' | 'moon' | 'golden';

export type TreasureChest = {
  session_id: string;
  reward: number;
  opened: boolean;
};

export type TreasureState = {
  coins: number;
  selectedIsland: TreasureIslandId | null;
  chests: TreasureChest[];
  purchased: TreasureIslandId[];
};

export const TREASURE_ISLANDS = [
  {
    id: 'crystal',
    name: 'Кристальный остров',
    description: 'Сияющие кристаллы и лавандовые оттенки.',
    price: 30,
    color: '#b69ce8',
  },
  {
    id: 'moon',
    name: 'Лунный остров',
    description: 'Загадочный мир под светом луны.',
    price: 100,
    color: '#829ee8',
  },
  {
    id: 'golden',
    name: 'Золотой остров',
    description: 'Тёплый мир в золотых оттенках.',
    price: 200,
    color: '#e5b95c',
  },
] as const;

export const EMPTY_TREASURE: TreasureState = {
  coins: 0,
  selectedIsland: null,
  chests: [],
  purchased: [],
};

export async function loadTreasure(
  userId: string,
): Promise<TreasureState> {
  const client = supabase;

  if (!client) return EMPTY_TREASURE;

  const [wallet, chests, purchases] = await Promise.all([
    client
      .from('treasure_wallets')
      .select('coins,selected_island')
      .eq('user_id', userId)
      .maybeSingle(),

    client
      .from('treasure_chests')
      .select('session_id,reward,opened')
      .eq('user_id', userId)
      .eq('opened', false)
      .order('created_at', { ascending: false }),

    client
      .from('treasure_purchases')
      .select('island_id')
      .eq('user_id', userId),
  ]);

  if (wallet.error) throw wallet.error;
  if (chests.error) throw chests.error;
  if (purchases.error) throw purchases.error;

  return {
    coins: wallet.data?.coins ?? 0,
    selectedIsland: (wallet.data?.selected_island ?? null) as TreasureIslandId | null,
    chests: chests.data ?? [],
    purchased: (purchases.data ?? []).map(
      (item) => item.island_id as TreasureIslandId,
    ),
  };
}

export async function openChest(
  sessionId: string,
): Promise<number> {
  if (!supabase) throw new Error('Supabase unavailable');

  const { data, error } = await supabase.rpc(
    'open_treasure_chest',
    { p_session: sessionId },
  );

  if (error) throw error;

  return Number(data);
}

export async function buyIsland(
  islandId: TreasureIslandId,
): Promise<boolean> {
  if (!supabase) throw new Error('Supabase unavailable');

  const { data, error } = await supabase.rpc(
    'buy_treasure_island',
    { p_island: islandId },
  );

  if (error) throw error;

  return data === true;
}


export async function selectIsland(
  islandId: TreasureIslandId | null,
): Promise<boolean> {
  if (!supabase) throw new Error('Supabase unavailable');

  const { data, error } = await supabase.rpc(
    'select_treasure_island',
    { p_island: islandId },
  );

  if (error) throw error;

  return data === true;
}
