import { PendingRewards } from '@/components/team/PendingRewards';
import { TeamChallenges } from '@/components/team/TeamChallenges';
import { GlobalLeaderboard } from '@/components/team/GlobalLeaderboard';
import { TeamIsland } from '@/components/team/TeamIsland';
import { StudyRooms } from '@/components/team/StudyRooms';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, UserPlus, Trophy, Crown,
  Clock, Target, Copy, RefreshCw, Sparkles,
} from 'lucide-react';

import { useAppState } from '@/AppStateContext';
import { PageShell } from '@/components/PageShell';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';

import {
  loadTeam,
  leaveTeam,
  removeTeamMember,
  rotateInvitation,
  createTeam,
  joinTeam,
  rankMembers,
  teamProgress,
  formatStudyTime,
  teamError,
} from '@/lib/teams';

import type {
  StudyTeam,
  LeaderboardPeriod,
} from '@/lib/teams';

const AVATAR_COLORS = [
  '#8eaf77',
  '#a798c3',
  '#729cb8',
  '#c6a16c',
  '#c58e91',
];

const INPUT_CLASS =
  'w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function TeamScreen() {
  const { stats, user } = useAppState();

  const [team, setTeam] = useState<StudyTeam | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [teamName, setTeamName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  const [period, setPeriod] =
    useState<LeaderboardPeriod>('week');

  const pending = useRef(false);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;

    try {
      const result = await loadTeam();

      if (id === requestId.current) {
        setTeam(result);
        setError('');
      }
    } catch (error) {
      if (id === requestId.current) {
        setError(teamError(error));
      }
    } finally {
      if (id === requestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    void refresh();

    const interval = window.setInterval(() => {
      if (!pending.current && !document.hidden) {
        void refresh();
      }
    }, 10000);

    return () => {
      requestId.current += 1;
      window.clearInterval(interval);
    };
  }, [refresh, stats.completed, user.id]);

  useEffect(() => {
    const update = () => void refresh();

    window.addEventListener('team-xp-updated', update);

    return () => {
      window.removeEventListener('team-xp-updated', update);
    };
  }, [refresh]);

  const perform = async (action: () => Promise<unknown>) => {
    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      await action();
      await refresh();
    } catch (error) {
      setError(teamError(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const copyInvitation = async () => {
    if (!team?.inviteCode) return;

    try {
      await navigator.clipboard.writeText(team.inviteCode);
      setMessage('Код приглашения скопирован!');
    } catch {
      setMessage('Скопируй код приглашения вручную.');
    }
  };

  if (!supabase) {
    return (
      <PageShell title="Команда">
        <div className="panel rounded-xl p-6 text-center">
          Командный режим доступен в облачном аккаунте.
        </div>
      </PageShell>
    );
  }

  if (loading) {
    return (
      <PageShell title="Команда">
        <div className="panel rounded-xl p-6" role="status">
          Загружаем команду…
        </div>
      </PageShell>
    );
  }

  if (!team) {
    return (
      <PageShell
        title="Учимся вместе"
        lead="Создайте общий остров и развивайте его вместе с друзьями."
      >
        {error && (
          <div
            role="alert"
            className="panel rounded-lg p-4 text-destructive"
          >
            {error}
            <Button
              variant="outline"
              className="ml-2"
              onClick={() => void refresh()}
            >
              Повторить
            </Button>
          </div>
        )}

        <div className="panel grid justify-items-center gap-3 rounded-xl p-8 text-center">
          <Users className="size-14 text-primary" />
          <h2 className="text-xl font-bold">
            Вместе к новым вершинам
          </h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Каждая завершённая сессия приносит опыт
            тебе и твоей команде.
          </p>
        </div>

        <div className="panel grid gap-2 rounded-xl p-5">
          <label htmlFor="team-display-name" className="font-semibold">
            Твой никнейм
          </label>

          <input
            id="team-display-name"
            value={displayName}
            maxLength={30}
            placeholder="Как тебя будут видеть друзья?"
            onChange={(e) => setDisplayName(e.target.value)}
            className={INPUT_CLASS}
          />

          <p className="text-xs text-muted-foreground">
            Участникам будет виден никнейм, а не твой email.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <form
            className="panel grid content-start gap-4 rounded-xl p-5"
            onSubmit={(e) => {
              e.preventDefault();
              void perform(() =>
                createTeam(teamName, displayName)
              );
            }}
          >
            <Users className="size-8 text-primary" />

            <h2 className="text-lg font-bold">
              Создать команду
            </h2>

            <label htmlFor="team-name" className="text-sm">
              Название команды
            </label>

            <input
              id="team-name"
              className={INPUT_CLASS}
              value={teamName}
              maxLength={40}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Study Island"
              required
            />

            <Button
              type="submit"
              disabled={
                busy ||
                teamName.trim().length < 2 ||
                !displayName.trim()
              }
            >
              Создать команду
            </Button>
          </form>

          <form
            className="panel grid content-start gap-4 rounded-xl p-5"
            onSubmit={(e) => {
              e.preventDefault();
              void perform(() =>
                joinTeam(inviteCode, displayName)
              );
            }}
          >
            <UserPlus className="size-8 text-primary" />

            <h2 className="text-lg font-bold">
              Вступить в команду
            </h2>

            <label htmlFor="team-invite-code" className="text-sm">
              Код приглашения
            </label>

            <input
              id="team-invite-code"
              className={INPUT_CLASS}
              value={inviteCode}
              maxLength={36}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Вставь код от друга"
              required
            />

            <Button
              type="submit"
              variant="outline"
              disabled={
                busy ||
                !inviteCode.trim() ||
                !displayName.trim()
              }
            >
              Присоединиться
            </Button>
          </form>
        </div>
        <GlobalLeaderboard />
    </PageShell>
    );
  }

  const progress = teamProgress(team.xp);
  const members = rankMembers(team.members, period);

  const maxXp = Math.max(
    1,
    ...members.map((member) =>
      period === 'week'
        ? member.weeklyXp
        : member.xp
    ),
  );

  return (
    <PageShell
      title={team.name}
      lead="Ваше пространство для совместной учёбы."
    >
      {error && (
        <p role="alert" className="panel rounded-lg p-3 text-destructive">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="panel rounded-lg p-3">
          {message}
        </p>
      )}

      <section className="panel grid gap-5 rounded-xl p-5">
        <div className="flex items-center gap-4">
          <div className="grid size-16 place-items-center rounded-xl bg-primary/15">
            <Users className="size-8 text-primary" />
          </div>

          <div className="flex-1">
            <h2 className="text-xl font-bold">{team.name}</h2>

            <p className="text-sm text-muted-foreground">
              Участники: {team.members.length}/20
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-muted-foreground">
              Уровень
            </p>

            <p className="text-3xl font-bold text-primary">
              {progress.level}
            </p>
          </div>
        </div>

        <div>
          <div className="mb-2 flex justify-between text-sm">
            <span>Командный опыт</span>
            <span className="font-semibold text-primary">
              {progress.current} / 1000 XP
            </span>
          </div>

          <div
            className="h-3 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Прогресс уровня команды"
            aria-valuemin={0}
            aria-valuemax={1000}
            aria-valuenow={progress.current}
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-500 motion-reduce:transition-none"
              style={{ width: `${progress.percent}%` }}
            />
          </div>

          <p className="mt-2 text-xs text-muted-foreground">
            Всего накоплено {team.xp.toLocaleString('ru-RU')} XP
          </p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <div className="panel grid gap-2 rounded-xl p-4">
          <Clock className="size-5 text-primary" />
          <p className="text-xs text-muted-foreground">
            Вместе учились
          </p>
          <p className="text-xl font-bold">
            {formatStudyTime(team.minutes)}
          </p>
        </div>

        <div className="panel grid gap-2 rounded-xl p-4">
          <Target className="size-5 text-primary" />
          <p className="text-xs text-muted-foreground">
            Завершено сессий
          </p>
          <p className="text-xl font-bold">
            {team.sessions}
          </p>
        </div>
      </div>

      {team.inviteCode && (
        <section className="panel grid gap-3 rounded-xl p-5">
          <h2 className="flex items-center gap-2 font-bold">
            <UserPlus className="size-5 text-primary" />
            Пригласить друзей
          </h2>

          <p className="text-sm text-muted-foreground">
            Отправь этот код другу, чтобы он вступил в команду.
          </p>

          <input
            aria-label="Код приглашения команды"
            value={team.inviteCode}
            readOnly
            className={INPUT_CLASS + ' font-mono text-xs'}
          />

          <Button
            variant="outline"
            onClick={() => void copyInvitation()}
          >
            <Copy className="size-4" />
            Скопировать приглашение
          </Button>
        </section>
      )}

      <TeamIsland key={team.id} xp={team.xp} />

      <TeamChallenges key={`challenges-${team.id}`} />

      <PendingRewards key={`rewards-${team.id}`} />

      <StudyRooms key={team.id} />

      <section className="panel grid gap-4 rounded-xl p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Trophy className="size-5 text-amber-400" />
            Таблица лидеров
          </h2>

          <Button
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={() => void refresh()}
            aria-label="Обновить рейтинг"
          >
            <RefreshCw className="size-4" />
          </Button>
        </div>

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

        <ol className="grid gap-2">
          {members.map((member, index) => {
            const xp = period === 'week'
              ? member.weeklyXp
              : member.xp;

            const avatarColor =
              AVATAR_COLORS[index % AVATAR_COLORS.length];

            return (
              <li
                key={member.userId}
                className={`flex items-center gap-3 rounded-lg border p-3 ${
                  member.isMe
                    ? 'border-primary/50 bg-primary/5'
                    : 'border-border'
                }`}
              >
                <div className="w-6 shrink-0 text-center font-bold tabular-nums">
                  {index === 0 && xp > 0 ? (
                    <Trophy className="mx-auto size-5 text-amber-400" />
                  ) : index + 1}
                </div>

                <div
                  className="grid size-10 shrink-0 place-items-center rounded-lg font-bold text-slate-900"
                  style={{ backgroundColor: avatarColor }}
                >
                  {member.name.charAt(0).toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <p className="truncate text-sm font-bold">
                      {member.name}
                    </p>

                    {member.isOwner && (
                      <span title="Создатель команды">
                        <Crown className="size-4 text-amber-400" />
                      </span>
                    )}

                    {member.isMe && (
                      <span className="text-xs text-primary">
                        Ты
                      </span>
                    )}
                  </div>

                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${xp / maxXp * 100}%`,
                        backgroundColor: avatarColor,
                      }}
                    />
                  </div>

                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Всего: {member.sessions} сессий
                  </p>
                </div>

                <p className="shrink-0 text-sm font-bold text-amber-400">
                  {xp.toLocaleString('ru-RU')} XP
                </p>
              </li>
            );
          })}
        </ol>

        <p className="text-xs text-muted-foreground">
          Рейтинг обновляется автоматически каждые 10 секунд,
          пока страница открыта. Новая неделя начинается
          в понедельник по UTC.
        </p>
      </section>

      <GlobalLeaderboard key={`league-${team.id}`} team={team} />

      <section className="panel grid gap-3 rounded-xl p-5">
        <h2 className="text-lg font-bold">
          Управление командой
        </h2>

        {team.isOwner && (
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                if (window.confirm(
                  'Обновить код приглашения? Старый код перестанет работать.',
                )) {
                  void perform(rotateInvitation);
                }
              }}
            >
              Обновить код приглашения
            </Button>

            {team.members.filter(
              (member) => !member.isMe,
            ).map((member) => (
              <div
                key={member.userId}
                className="flex items-center justify-between gap-2 rounded-lg border p-3"
              >
                <span className="truncate text-sm font-semibold">
                  {member.name}
                </span>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(
                      `Исключить ${member.name} из команды?`,
                    )) {
                      void perform(
                        () => removeTeamMember(member.userId),
                      );
                    }
                  }}
                >
                  Исключить
                </Button>
              </div>
            ))}
          </>
        )}

        <Button
          variant="destructive"
          disabled={busy}
          onClick={() => {
            if (window.confirm(
              'Покинуть команду? Заработанный опыт останется в команде. Если участников больше нет, команда будет удалена.',
            )) {
              void perform(leaveTeam);
            }
          }}
        >
          Покинуть команду
        </Button>
      </section>

      <section className="panel grid gap-3 rounded-xl p-5">
        <Sparkles className="size-7 text-primary" />

        <h2 className="font-bold">
          Каждая минута имеет значение
        </h2>

        <p className="text-sm text-muted-foreground">
          За каждую минуту завершённой сессии команда
          получает 10 XP. Каждые 1000 XP открывают новый уровень.
        </p>

        <Button asChild>
          <Link to="/">
            Начать учиться
          </Link>
        </Button>
      </section>
    </PageShell>
  );
}
