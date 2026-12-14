import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Users, Coffee, Plus, Crown,
  CheckCircle, LogOut, RefreshCw,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  loadRooms,
  createRoom,
  joinRoom,
  leaveRoom,
  setRoomReady,
} from '@/lib/teams';

import type { StudyRoom } from '@/lib/teams';

const INPUT =
  'w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function StudyRooms() {
  const [rooms, setRooms] = useState<StudyRoom[]>([]);
  const [name, setName] = useState('');
  const [duration, setDuration] = useState(25);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pending = useRef(false);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;

    try {
      const result = await loadRooms();

      if (id === requestId.current) {
        setRooms(result);
        setError('');
      }
    } catch {
      if (id === requestId.current) {
        setError('Не удалось загрузить учебные комнаты.');
      }
    } finally {
      if (id === requestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();

    const interval = window.setInterval(() => {
      if (!pending.current && !document.hidden) {
        void refresh();
      }
    }, 5000);

    return () => {
      requestId.current += 1;
      window.clearInterval(interval);
    };
  }, [refresh]);

  const perform = async (action: () => Promise<unknown>) => {
    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setError('');

    try {
      await action();
      await refresh();
    } catch (error) {
      const message =
        typeof error === 'object' &&
        error !== null &&
        'message' in error
          ? String(error.message)
          : '';

      setError(
        message.includes('Already in a room')
          ? 'Сначала покинь текущую комнату.'
          : message.includes('Room limit reached')
            ? 'Достигнут лимит комнат команды.'
            : 'Не удалось выполнить действие. Попробуй снова.',
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const currentRoom = rooms.find((room) =>
    room.members.some((member) => member.isMe),
  );

  const me = currentRoom?.members.find(
    (member) => member.isMe,
  );

  return (
    <section className="panel grid gap-4 rounded-xl p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Coffee className="size-5 text-primary" />
          Учебные комнаты
        </h2>

        <Button
          variant="ghost"
          size="icon"
          disabled={busy}
          onClick={() => void refresh()}
          aria-label="Обновить комнаты"
        >
          <RefreshCw className="size-4" />
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          Загружаем комнаты…
        </p>
      )}

      {currentRoom && (
        <article className="grid gap-4 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">
              {currentRoom.name}
            </h3>

            <span className="rounded-md bg-primary/15 px-2 py-1 text-xs text-primary">
              Ты в комнате
            </span>
          </div>

          <div className="rounded-xl bg-background/60 p-5 text-center">
            <p className="text-xs text-muted-foreground">
              Продолжительность сессии
            </p>

            <p className="my-2 text-4xl font-bold tabular-nums text-primary">
              {String(currentRoom.durationMinutes).padStart(2, '0')}:00
            </p>

            <p className="text-sm text-muted-foreground">
              Ожидание участников
            </p>
          </div>

          <p className="text-sm font-semibold">
            Готовы: {
              currentRoom.members.filter(
                (member) => member.ready,
              ).length
            } из {currentRoom.members.length}
          </p>

          <div className="grid gap-2">
            {currentRoom.members.map((member) => (
              <div
                key={member.userId}
                className="flex items-center gap-3 rounded-lg bg-background/50 p-3"
              >
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/15 font-bold text-primary">
                  {member.name.charAt(0).toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-bold">
                      {member.name}
                    </p>

                    {member.isOwner && (
                      <Crown className="size-4 shrink-0 text-amber-400" />
                    )}

                    {member.isMe && (
                      <span className="text-xs text-primary">
                        Ты
                      </span>
                    )}
                  </div>
                </div>

                <span className={
                  member.ready
                    ? 'text-xs text-primary'
                    : 'text-xs text-muted-foreground'
                }>
                  {member.ready ? 'Готов' : 'Ожидание'}
                </span>
              </div>
            ))}
          </div>

          <Button
            disabled={busy}
            variant={me?.ready ? 'secondary' : 'default'}
            onClick={() => void perform(
              () => setRoomReady(!me?.ready),
            )}
          >
            <CheckCircle className="size-4" />
            {me?.ready ? 'Отменить готовность' : 'Я готов'}
          </Button>

          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void perform(leaveRoom)}
          >
            <LogOut className="size-4" />
            Покинуть комнату
          </Button>
        </article>
      )}

      {!currentRoom && !loading && (
        <form
          className="grid gap-3 rounded-lg border p-4"
          onSubmit={(e) => {
            e.preventDefault();

            void perform(async () => {
              await createRoom(name, duration);
              setName('');
            });
          }}
        >
          <h3 className="flex items-center gap-2 font-semibold">
            <Plus className="size-4" />
            Создать комнату
          </h3>

          <label htmlFor="room-name" className="text-sm">
            Название комнаты
          </label>

          <input
            id="room-name"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="Готовимся к экзамену"
            className={INPUT}
            required
          />

          <label htmlFor="room-duration" className="text-sm">
            Продолжительность
          </label>

          <select
            id="room-duration"
            className={INPUT}
            value={duration}
            onChange={(e) =>
              setDuration(Number(e.target.value))
            }
          >
            <option value={1}>1 минута</option>
            <option value={15}>15 минут</option>
            <option value={25}>25 минут</option>
            <option value={50}>50 минут</option>
            <option value={60}>60 минут</option>
          </select>

          <Button
            type="submit"
            disabled={busy || name.trim().length < 2}
          >
            Создать комнату
          </Button>
        </form>
      )}

      {rooms.filter(
        (room) => room.id !== currentRoom?.id,
      ).map((room) => (
        <article
          key={room.id}
          className="flex flex-wrap items-center gap-3 rounded-lg border p-4"
        >
          <div className="grid size-12 place-items-center rounded-lg bg-primary/10">
            <Users className="size-6 text-primary" />
          </div>

          <div className="min-w-[120px] flex-1">
            <h3 className="font-bold">{room.name}</h3>

            <p className="text-xs text-muted-foreground">
              {room.members.length} участн. · {
                room.durationMinutes
              } мин
            </p>
          </div>

          <Button
            variant="outline"
            disabled={busy || !!currentRoom}
            onClick={() => void perform(
              () => joinRoom(room.id),
            )}
          >
            Войти
          </Button>
        </article>
      ))}

      {!loading && rooms.length === 0 && (
        <p className="text-center text-sm text-muted-foreground">
          Пока нет учебных комнат. Создай первую!
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        Список комнат и готовность участников
        обновляются каждые 5 секунд.
      </p>
    </section>
  );
}
