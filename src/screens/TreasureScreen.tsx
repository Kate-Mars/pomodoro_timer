import { TreasureChest } from '@/components/TreasureChest';
import { TreasurePreview } from '@/components/world/TreasurePreview';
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

      <section className="panel grid gap-3 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold">Коллекция островов</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading
                ? 'Загрузка…'
                : `Собрано ${state.purchased.length} из ${TREASURE_ISLANDS.length}`}
            </p>
          </div>

          <Sparkles className="size-7 text-amber-400" />
        </div>

        <div
          role="progressbar"
          aria-label="Прогресс коллекции"
          aria-valuemin={0}
          aria-valuemax={TREASURE_ISLANDS.length}
          aria-valuenow={state.purchased.length}
          className="h-2.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{
              width: `${state.purchased.length / TREASURE_ISLANDS.length * 100}%`,
            }}
          />
        </div>

        {state.purchased.length === TREASURE_ISLANDS.length && (
          <p className="text-sm font-semibold text-amber-400">
            Коллекция полностью собрана!
          </p>
        )}
      </section>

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
                className="group grid justify-items-center gap-3 rounded-lg border border-amber-400/30 bg-amber-400/5 p-4"
              >
                <TreasureChest />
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


        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TREASURE_ISLANDS.map((island) => {
            const owned = state.purchased.includes(island.id);
            const selected = state.selectedIsland === island.id;
            const affordable = state.coins >= island.price;

            return (
              <article
                key={island.id}
                className={`overflow-hidden rounded-xl border transition-colors ${
                  selected
                    ? 'border-primary'
                    : 'border-border'
                }`}
              >
                <div className="relative">
                  <TreasurePreview island={island.id} />

                  {owned && (
                    <span className="absolute right-2 top-2 rounded-md bg-black/60 px-2 py-1 text-xs text-white">
                      {selected ? 'Активный' : 'В коллекции'}
                    </span>
                  )}
                </div>

                <div className="grid gap-3 p-4">
                  <div>
                    <h3 className="font-bold">{island.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {island.description}
                    </p>
                  </div>

                  {!owned && (
                    <p className="flex items-center gap-2 font-semibold text-amber-400">
                      <Coins className="size-4" />
                      {island.price} монет
                    </p>
                  )}

                  <Button
                    className="w-full"
                    variant={owned ? 'secondary' : 'default'}
                    disabled={
                      loading ||
                      busy ||
                      selected ||
                      (!owned && !affordable)
                    }
                    onClick={() =>
                      owned
                        ? handleSelect(island.id)
                        : handleBuy(island.id)
                    }
                  >
                    {selected ? (
                      <><Check className="size-4" /> Выбран</>
                    ) : owned ? (
                      'Выбрать остров'
                    ) : affordable ? (
                      'Купить остров'
                    ) : (
                      <><Lock className="size-4" /> Не хватает монет</>
                    )}
                  </Button>

                  {!owned && !affordable && !loading && (
                    <p className="text-center text-xs text-muted-foreground">
                      Осталось накопить {island.price - state.coins} монет
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </PageShell>
  );
}
