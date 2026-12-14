import {
  useCallback, useEffect, useRef, useState,
} from 'react';

import {
  Play, Square, Sparkles, CheckCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/button';

import {
  loadRoomTimer,
  startRoomSession,
  cancelRoomSession,
  claimRoomXp,
} from '@/lib/teams';

import type {
  StudyRoom,
  RoomTimerState,
} from '@/lib/teams';

type Props = {
  room: StudyRoom;
  disabled?: boolean;
};

export function RoomTimer({ room, disabled }: Props) {
  const [session, setSession] =
    useState<RoomTimerState | null>(null);

  const [now, setNow] = useState(Date.now());
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reward, setReward] = useState<number | null>(null);

  const operation = useRef(false);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    const before = Date.now();

    try {
      const result = await loadRoomTimer(room.id);
      const after = Date.now();

      if (id !== requestId.current) return;

      setSession(result);

      if (result) {
        setOffset(
          Date.parse(result.serverNow) -
          (before + after) / 2,
        );
      }

      setError('');
    } catch {
      if (id === requestId.current) {
        setError('Не удалось синхронизировать таймер.');
      }
    } finally {
      if (id === requestId.current) {
        setLoading(false);
      }
    }
  }, [room.id]);

  useEffect(() => {
    void refresh();

    const sync = window.setInterval(() => {
      if (!operation.current && !document.hidden) {
        void refresh();
      }
    }, 3000);

    const tick = window.setInterval(
      () => setNow(Date.now()),
      250,
    );

    return () => {
      requestId.current += 1;
      window.clearInterval(sync);
      window.clearInterval(tick);
    };
  }, [refresh]);

  const perform = async (action: () => Promise<void>) => {
    if (operation.current) return;

    operation.current = true;
    setBusy(true);
    setError('');

    try {
      await action();
      await refresh();
    } catch {
      setError(
        'Не удалось выполнить действие. Проверь сеть и попробуй снова.',
      );
    } finally {
      operation.current = false;
      setBusy(false);
    }
  };

  const serverNow = now + offset;

  const start = session
    ? Date.parse(session.startedAt)
    : 0;

  const end = session
    ? Date.parse(session.endsAt)
    : 0;

  const waiting = !!session &&
    !session.cancelled &&
    serverNow < start;

  const running = !!session &&
    !session.cancelled &&
    serverNow >= start &&
    serverNow < end;

  const finished = !!session &&
    !session.cancelled &&
    serverNow >= end;

  const active = waiting || running;

  const allReady = room.members.length > 0 &&
    room.members.every((member) => member.ready);

  const remaining = active
    ? Math.max(
        0,
        Math.ceil(
          ((waiting ? end - start : end - serverNow)) / 1000,
        ),
      )
    : finished
      ? 0
      : room.durationMinutes * 60;

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;

  const total = session
    ? session.durationMinutes * 60
    : room.durationMinutes * 60;

  const progress = finished
    ? 100
    : active
      ? Math.min(
          100,
          Math.max(0, (1 - remaining / total) * 100),
        )
      : 0;

  const canClaim = finished &&
    session?.participating &&
    !session.claimed;

  const blocked = busy || disabled || loading;

  return (
    <div className="grid gap-4 rounded-xl bg-background/60 p-5">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          {loading
            ? 'Синхронизация…'
            : waiting
              ? `Начало через ${Math.max(
                  0,
                  Math.ceil((start - serverNow) / 1000),
                )} сек.`
              : running
                ? 'Время концентрироваться'
                : finished
                  ? 'Сессия завершена!'
                  : session?.cancelled
                    ? 'Сессия отменена'
                    : 'Ожидание участников'}
        </p>

        <div className="relative mx-auto my-4 grid size-48 place-items-center">
          <svg
            viewBox="0 0 200 200"
            className="absolute inset-0 size-full"
            aria-hidden="true"
          >
            <circle
              cx="100"
              cy="100"
              r="91"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              className="text-muted"
            />

            <circle
              cx="100"
              cy="100"
              r="91"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={
                `${progress / 100 * 572} 572`
              }
              transform="rotate(-90 100 100)"
              className="text-primary"
            />
          </svg>

          <p
            role="timer"
            className="text-4xl font-bold tabular-nums text-primary"
          >
            {String(minutes).padStart(2, '0')}:
            {String(seconds).padStart(2, '0')}
          </p>
        </div>

        <p className="flex items-center justify-center gap-2 text-sm text-amber-400">
          <Sparkles className="size-4" />
          {(session?.durationMinutes ?? room.durationMinutes) * 10}
          {' '}XP за завершение
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {reward !== null && (
        <div
          role="status"
          className="rounded-lg border border-amber-400/40 p-3 text-center"
        >
          <p className="text-2xl font-bold text-amber-400">
            +{reward} XP
          </p>
          <p className="text-sm">
            Опыт добавлен к командному рейтингу
          </p>
        </div>
      )}

      {room.isOwner && !active && (
        <Button
          disabled={blocked || !allReady || !!canClaim}
          onClick={() => void perform(async () => {
            setReward(null);
            await startRoomSession(room.id);
          })}
        >
          <Play className="size-4" />
          Начать совместную сессию
        </Button>
      )}

      {room.isOwner && !active && !allReady && (
        <p className="text-center text-xs text-muted-foreground">
          Все участники должны быть готовы.
        </p>
      )}

      {room.isOwner && active && (
        <Button
          variant="outline"
          disabled={blocked}
          onClick={() => {
            if (window.confirm(
              'Остановить сессию для всех участников?',
            )) {
              void perform(async () => {
                await cancelRoomSession(room.id);
              });
            }
          }}
        >
          <Square className="size-4" />
          Остановить сессию
        </Button>
      )}

      {canClaim && session && (
        <Button
          disabled={blocked}
          onClick={() => void perform(async () => {
            const amount = await claimRoomXp(session.id);

            setReward(amount);
            window.dispatchEvent(new Event('team-xp-updated'));
          })}
        >
          <Sparkles className="size-4" />
          Получить {session.durationMinutes * 10} XP
        </Button>
      )}

      {finished && session?.claimed && (
        <p className="flex items-center justify-center gap-2 text-sm text-primary">
          <CheckCircle className="size-4" />
          Награда получена
        </p>
      )}
    </div>
  );
}
