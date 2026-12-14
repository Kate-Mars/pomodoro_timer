import { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  loadPendingRoomRewards,
  claimRoomXp,
} from '@/lib/teams';
import type { PendingRoomReward } from '@/lib/teams';

export function PendingRewards() {
  const [rewards, setRewards] = useState<PendingRoomReward[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;

    try {
      const result = await loadPendingRoomRewards();

      if (id === requestId.current) {
        setRewards(result);
        setError('');
      }
    } catch {
      if (id === requestId.current) {
        setError('Не удалось загрузить награды.');
      }
    }
  }, []);

  useEffect(() => {
    const update = () => void refresh();

    void refresh();

    const interval = window.setInterval(() => {
      if (!pending.current && !document.hidden) {
        void refresh();
      }
    }, 5000);

    window.addEventListener('team-xp-updated', update);

    return () => {
      requestId.current += 1;
      window.clearInterval(interval);
      window.removeEventListener('team-xp-updated', update);
    };
  }, [refresh]);

  const claim = async (sessionId: string) => {
    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const xp = await claimRoomXp(sessionId);

      setMessage(
        xp > 0
          ? `Получено ${xp} XP!`
          : 'Дополнительный XP за эту сессию не начислен.',
      );

      await refresh();
      window.dispatchEvent(new Event('team-xp-updated'));
    } catch {
      setError('Не удалось получить награду.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  if (!rewards.length && !message && !error) {
    return null;
  }

  return (
    <section className="panel grid gap-4 rounded-xl p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Gift className="size-6 text-amber-400" />
        Награды за учёбу
      </h2>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="text-sm text-primary">
          {message}
        </p>
      )}

      {rewards.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Доступно {rewards.reduce(
            (sum, reward) => sum + reward.xp, 0,
          )} XP
        </p>
      )}

      {rewards.map((reward) => (
        <article
          key={reward.sessionId}
          className="grid gap-3 rounded-lg border p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-bold">{reward.roomName}</h3>
              <p className="text-xs text-muted-foreground">
                {reward.durationMinutes} мин. · {
                  new Date(reward.endedAt).toLocaleString('ru-RU')
                }
              </p>
            </div>

            <span className="shrink-0 font-bold text-amber-400">
              +{reward.xp} XP
            </span>
          </div>

          <Button
            disabled={busy}
            onClick={() => void claim(reward.sessionId)}
          >
            <Sparkles className="size-4" />
            Получить награду
          </Button>
        </article>
      ))}
    </section>
  );
}
