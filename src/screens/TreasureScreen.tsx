import { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Gift, Lock, Check, Sparkles } from 'lucide-react';
import { useAppState } from '@/AppStateContext';
import { PageShell } from '@/components/PageShell';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import {
  EMPTY_TREASURE,
  TREASURE_ISLANDS,
  loadTreasure,
  openChest,
  buyIsland,
  selectIsland,
} from '@/lib/treasure';
import type { TreasureIslandId } from '@/lib/treasure';

export function TreasureScreen() {
  const { user, stats } = useAppState();

  const [state, setState] = useState(EMPTY_TREASURE);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [reward, setReward] = useState(0);
  const operation = useRef(false);

  const refresh = useCallback(async () => {
    const next = await loadTreasure(user.id);
    setState(next);
  }, [user.id]);

  useEffect(() => {
    let active = true;

    loadTreasure(user.id)
      .then((next) => {
        if (active) {
          setState(next);
          setError('');
        }
      })
      .catch(() => {
        if (active) setError('Не удалось загрузить сокровища.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user.id, stats.completed]);

  const perform = async (action: () => Promise<void>) => {
    if (operation.current) return;

    operation.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    setReward(0);

    try {
      await action();
      await refresh();
    } catch {
      setError('Не удалось выполнить операцию. Обновите данные и попробуйте снова.');
    } finally {
      operation.current = false;
      setBusy(false);
    }
  };

  const handleOpen = (sessionId: string) => {
    void perform(async () => {
      const amount = await openChest(sessionId);

      setReward(amount);
      setMessage(
        amount > 0
          ? `Ты получил ${amount} монет!`
          : 'Этот сундук уже открыт.',
      );
    });
  };

  const handleBuy = (id: TreasureIslandId) => {
    void perform(async () => {
      const success = await buyIsland(id);

      setMessage(
        success
          ? 'Новый остров теперь в твоей коллекции!'
          : 'Недостаточно монет.',
      );
    });
  };


  const handleSelect = (id: TreasureIslandId | null) => {
    void perform(async () => {
      const success = await selectIsland(id);

      if (!success) {
        setMessage('Сначала приобрети этот остров.');
        return;
      }

      window.dispatchEvent(new Event('treasure-updated'));

      setMessage(
        id
          ? 'Новый остров выбран!'
          : 'Обычное оформление восстановлено.',
      );
    });
  };

  if (!supabase) {
    return (
      <PageShell title="Сокровища острова">
        <div className="panel rounded-lg p-5">
          Сокровища доступны в облачном аккаунте.
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Сокровища острова"
      lead="Завершай сессии, открывай сундуки и собирай уникальные острова."
    >
      <div className="panel flex items-center justify-between rounded-lg p-5">
        <div>
          <p className="text-sm text-muted-foreground">
            Твой баланс
          </p>
          <p className="mt-2 flex items-center gap-2 text-3xl font-bold text-amber-400">
            <Coins />
            {loading ? '…' : state.coins}
          </p>
        </div>
        <Sparkles className="size-10 text-amber-400" />
      </div>

      {error && (
        <p role="alert" className="panel rounded-lg p-3 text-destructive">
          {error}
        </p>
      )}

      {message && (
        <div
          role="status"
          className="panel rounded-lg border border-amber-400/40 p-4 text-center"
        >
          {reward > 0 && (
            <p className="animate-bounce text-3xl font-bold text-amber-400">
              +{reward}
            </p>
          )}
          <p>{message}</p>
        </div>
      )}

      <section className="panel grid gap-4 rounded-lg p-5">
        <h2 className="text-lg font-bold">Мои сундуки</h2>

        {loading ? (
          <p>Загружаем сокровища…</p>
        ) : state.chests.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-6 text-center">
            <Gift className="size-12 text-muted-foreground" />
            <p>Пока нет сундуков</p>
            <p className="text-sm text-muted-foreground">
              Заверши сессию, чтобы получить награду.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {state.chests.map((chest) => (
              <div
                key={chest.session_id}
                className="grid justify-items-center gap-3 rounded-lg border border-amber-400/30 bg-amber-400/5 p-4"
              >
                <div className="text-6xl" aria-hidden="true">
                  🎁
                </div>
                <p className="font-semibold">
                  Сундук за сессию
                </p>
                <Button
                  disabled={busy}
                  onClick={() => handleOpen(chest.session_id)}
                >
                  Открыть сундук
                </Button>
              </div>
            ))}
          </div>
        )}

        <Button
          variant="outline"
          disabled={busy || loading}
          onClick={() => void perform(async () => {})}
        >
          Обновить сокровища
        </Button>
      </section>

      <section className="panel grid gap-4 rounded-lg p-5">
        <h2 className="text-lg font-bold">Магазин островов</h2>

        {state.selectedIsland && (
          <Button
            variant="outline"
            disabled={busy || loading}
            onClick={() => handleSelect(null)}
          >
            Вернуть обычный остров
          </Button>
        )}


        {TREASURE_ISLANDS.map((island) => {
          const owned = state.purchased.includes(island.id);
          const affordable = state.coins >= island.price;

          return (
            <div
              key={island.id}
              className="flex flex-wrap items-center gap-4 rounded-lg border p-4"
            >
              <div
                className="grid size-16 place-items-center rounded-lg"
                style={{ backgroundColor: island.color }}
              >
                <Sparkles className="size-8 text-white" />
              </div>

              <div className="min-w-[140px] flex-1">
                <p className="font-bold">{island.name}</p>
                <p className="text-xs text-muted-foreground">
                  {island.description}
                </p>
                <p className="mt-2 flex items-center gap-1 text-sm text-amber-400">
                  <Coins className="size-4" />
                  {island.price}
                </p>
              </div>

              <Button
                variant={owned ? 'secondary' : 'default'}
                disabled={loading || busy || (!owned && !affordable) || state.selectedIsland === island.id}
                onClick={() => owned ? handleSelect(island.id) : handleBuy(island.id)}
              >
                {owned ? (
                  <><Check className="size-4" /> {
                    state.selectedIsland === island.id
                      ? 'Выбран'
                      : 'Выбрать'
                  }</>
                ) : affordable ? (
                  'Купить'
                ) : (
                  <><Lock className="size-4" /> Не хватает</>
                )}
              </Button>
            </div>
          );
        })}
      </section>
    </PageShell>
  );
}
