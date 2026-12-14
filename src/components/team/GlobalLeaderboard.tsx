import {
  useCallback, useEffect, useRef, useState,
} from 'react';

import {
  Trophy, Crown, Trees, Users,
  Globe, RefreshCw, Medal,
} from 'lucide-react';

import { Button } from '@/components/ui/button';

import {
  loadGlobalLeaderboard,
  loadTeamVisibility,
  setTeamVisibility,
  formatStudyTime,
} from '@/lib/teams';

import type {
  StudyTeam,
  LeaderboardPeriod,
  GlobalLeaderboard as LeaderboardData,
  GlobalTeam,
} from '@/lib/teams';

type Props = {
  team?: StudyTeam | null;
};

const EMPTY: LeaderboardData = {
  leaders: [],
  myRank: null,
};

const COLORS = [
  '#d6b660',
  '#a5b6c4',
  '#bd8a61',
];

function Podium({ leaders }: { leaders: GlobalTeam[] }) {
  const positions = [leaders[1], leaders[0], leaders[2]];

  return (
    <div className="grid grid-cols-3 items-end gap-2 rounded-xl bg-background/40 p-3">
      {positions.map((entry, index) => {
        if (!entry) {
          return <div key={index} />;
        }

        const height = entry.rank === 1
          ? 100
          : entry.rank === 2
            ? 75
            : 55;

        const color = COLORS[entry.rank - 1];

        return (
          <div
            key={entry.id}
            className="grid min-w-0 justify-items-center gap-2"
          >
            {entry.rank === 1 ? (
              <Crown className="size-7 text-amber-400" />
            ) : (
              <Medal
                className="size-6"
                style={{ color }}
              />
            )}

            <div className="grid size-12 place-items-center rounded-xl bg-primary/15">
              <Trees className="size-7 text-primary" />
            </div>

            <p className="w-full truncate text-center text-xs font-bold">
              {entry.name}
            </p>

            <p className="text-center text-xs text-amber-400">
              {entry.xp.toLocaleString('ru-RU')} XP
            </p>

            <div
              className="grid w-full place-items-center rounded-t-lg text-2xl font-bold text-slate-900"
              style={{
                height,
                backgroundColor: color,
              }}
            >
              {entry.rank}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function GlobalLeaderboard({ team }: Props) {
  const [period, setPeriod] =
    useState<LeaderboardPeriod>('week');

  const [data, setData] =
    useState<LeaderboardData>(EMPTY);

  const [visibility, setVisibility] = useState(false);
  const [visibilityReady, setVisibilityReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;

    try {
      const result = await loadGlobalLeaderboard(period);

      if (id === requestId.current) {
        setData(result);
        setError('');
      }
    } catch {
      if (id === requestId.current) {
        setError('Не удалось загрузить рейтинг.');
      }
    } finally {
      if (id === requestId.current) {
        setLoading(false);
      }
    }
  }, [period]);

  useEffect(() => {
    setLoading(true);
    void refresh();

    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void refresh();
      }
    }, 30000);

    return () => {
      requestId.current += 1;
      window.clearInterval(interval);
    };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setVisibilityReady(false);

    if (team?.id) {
      loadTeamVisibility()
        .then((value) => {
          if (active) {
            setVisibility(value);
            setVisibilityReady(true);
          }
        })
        .catch(() => {
          if (active) {
            setError(
              'Не удалось загрузить настройку публичности.',
            );
          }
        });
    }

    return () => {
      active = false;
    };
  }, [team?.id, team?.isOwner]);

  const changeVisibility = async () => {
    if (busy || !team?.isOwner || !visibilityReady) return;

    if (!visibility && !window.confirm(
      'Опубликовать название команды и общую статистику для других пользователей?',
    )) return;

    setBusy(true);
    setError('');

    try {
      const result = await setTeamVisibility(!visibility);
      setVisibility(result);
      await refresh();
    } catch {
      setError('Не удалось изменить публичность команды.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel grid gap-4 rounded-xl p-5">
      <div className="flex items-center gap-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-amber-400/10">
          <Trophy className="size-7 text-amber-400" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">
            Лига островов
          </h2>

          <p className="text-xs text-muted-foreground">
            Глобальный рейтинг команд
          </p>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => void refresh()}
          aria-label="Обновить глобальный рейтинг"
        >
          <RefreshCw className="size-4" />
        </Button>
      </div>

      {team?.isOwner && (
        <div className="grid gap-3 rounded-lg border p-4">
          <div className="flex items-center gap-2">
            <Globe className="size-5 text-primary" />

            <h3 className="font-semibold">
              Публичность команды
            </h3>
          </div>

          <p className="text-sm text-muted-foreground">
            {visibility
              ? 'Команда участвует в глобальном рейтинге.'
              : 'Команда пока не участвует в глобальном рейтинге.'}
          </p>

          <Button
            variant={visibility ? 'outline' : 'default'}
            disabled={busy || !visibilityReady}
            onClick={() => void changeVisibility()}
          >
            {visibility
              ? 'Скрыть команду'
              : 'Участвовать в рейтинге'}
          </Button>

          <p className="text-xs text-muted-foreground">
            Другие пользователи увидят название команды,
            опыт и общую статистику. Данные участников
            и приглашения останутся закрытыми.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant={period === 'week' ? 'default' : 'outline'}
          aria-pressed={period === 'week'}
          onClick={() => setPeriod('week')}
        >
          За неделю
        </Button>

        <Button
          variant={period === 'all' ? 'default' : 'outline'}
          aria-pressed={period === 'all'}
          onClick={() => setPeriod('all')}
        >
          За всё время
        </Button>
      </div>

      {loading ? (
        <p role="status" className="py-5 text-center text-sm text-muted-foreground">
          Загружаем рейтинг…
        </p>
      ) : data.leaders.length === 0 ? (
        <div className="grid justify-items-center gap-3 py-8 text-center">
          <Trophy className="size-12 text-muted-foreground" />

          <h3 className="font-bold">
            Лига только начинается!
          </h3>

          <p className="text-sm text-muted-foreground">
            Пока нет команд, опубликовавших свой результат.
          </p>
        </div>
      ) : (
        <>
          <Podium leaders={data.leaders.slice(0, 3)} />

          {data.myRank !== null && (
            <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/5 p-3">
              <span className="text-sm font-semibold">
                Место твоей команды
              </span>

              <span className="text-xl font-bold text-primary">
                #{data.myRank}
              </span>
            </div>
          )}

          <ol className="grid gap-2">
            {data.leaders.map((entry) => (
              <li
                key={entry.id}
                className={`flex items-center gap-3 rounded-lg border p-3 ${
                  entry.isMine
                    ? 'border-primary/50 bg-primary/5'
                    : 'border-border'
                }`}
              >
                <div
                  className="w-7 shrink-0 text-center font-bold"
                  style={{
                    color: COLORS[entry.rank - 1],
                  }}
                >
                  {entry.rank}
                </div>

                <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/15">
                  <Trees className="size-5 text-primary" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">
                    {entry.name}
                  </p>

                  {entry.isMine && (
                    <p className="text-[11px] text-primary">
                      Твоя команда
                    </p>
                  )}

                  <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Users className="size-3" />
                    {entry.members} · Уровень {entry.level}
                  </p>

                  <p className="text-[11px] text-muted-foreground">
                    Всего: {formatStudyTime(entry.minutes)}
                  </p>
                </div>

                <p className="shrink-0 text-sm font-bold text-amber-400">
                  {entry.xp.toLocaleString('ru-RU')} XP
                </p>
              </li>
            ))}
          </ol>
        </>
      )}

      <p className="text-xs text-muted-foreground">
        Отображаются 50 лучших команд. Рейтинг
        обновляется каждые 30 секунд.
      </p>
    </section>
  );
}
