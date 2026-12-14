import {
  useCallback, useEffect, useRef, useState,
} from 'react';

import {
  Compass, Trophy, Sprout, Users,
  Flame, Clock, Castle, Crown,
  Flag, Target, Zap, Lock,
  CheckCircle, RefreshCw,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { loadTeamChallenges } from '@/lib/teams';

import {
  WEEKLY_GOALS,
  ACHIEVEMENTS,
  challengeProgress,
} from '@/lib/teamChallenges';

import type { TeamChallengesData } from '@/lib/teams';

const GOAL_ICONS = [
  Flag, Clock, Target, Zap, Users,
];

const ACHIEVEMENT_ICONS = [
  Sprout, Users, Flame, Clock, Castle, Crown,
];

export function TeamChallenges() {
  const [data, setData] =
    useState<TeamChallengesData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;

    try {
      const result = await loadTeamChallenges();

      if (id === requestId.current) {
        setData(result);
        setError('');
      }
    } catch {
      if (id === requestId.current) {
        setError('Не удалось загрузить достижения.');
      }
    } finally {
      if (id === requestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();

    const update = () => void refresh();

    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void refresh();
      }
    }, 10000);

    window.addEventListener(
      'team-xp-updated',
      update,
    );

    return () => {
      requestId.current += 1;
      window.clearInterval(interval);

      window.removeEventListener(
        'team-xp-updated',
        update,
      );
    };
  }, [refresh]);

  const goalsCompleted = WEEKLY_GOALS.filter(
    (goal) => data?.completedGoals.includes(goal.id),
  ).length;

  const achievementsCompleted = ACHIEVEMENTS.filter(
    (achievement) =>
      data?.achievements.includes(achievement.id),
  ).length;

  return (
    <section className="panel grid gap-5 rounded-xl p-5">
      <div className="flex items-center gap-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/15">
          <Compass className="size-7 text-primary" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">
            Экспедиции
          </h2>

          <p className="text-xs text-muted-foreground">
            Общие цели и достижения команды
          </p>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => void refresh()}
          aria-label="Обновить достижения"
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
        <p role="status" className="text-sm">
          Загружаем экспедиции…
        </p>
      )}

      {data && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="font-bold">
              Цели недели
            </h3>

            <span className="text-sm font-bold text-primary">
              {goalsCompleted}/{WEEKLY_GOALS.length}
            </span>
          </div>

          <p className="text-xs text-muted-foreground">
            Следующее обновление целей: {
              new Date(data.weekEnd).toLocaleDateString(
                'ru-RU',
                {
                  day: 'numeric',
                  month: 'long',
                  timeZone: 'UTC',
                },
              )
            } в 00:00 UTC
          </p>

          <div className="grid gap-3">
            {WEEKLY_GOALS.map((goal, index) => {
              const Icon = GOAL_ICONS[index];

              const progress = challengeProgress(
                goal,
                data,
                data.completedGoals,
              );

              return (
                <article
                  key={goal.id}
                  className={`grid gap-3 rounded-lg border p-4 ${
                    progress.completed
                      ? 'border-primary/40 bg-primary/5'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="size-5 shrink-0 text-primary" />

                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-bold">
                        {goal.name}
                      </h4>

                      <p className="text-xs text-muted-foreground">
                        {goal.description}
                      </p>
                    </div>

                    {progress.completed && (
                      <CheckCircle className="size-5 text-primary" />
                    )}
                  </div>

                  <div
                    role="progressbar"
                    aria-label={goal.name}
                    aria-valuemin={0}
                    aria-valuemax={goal.target}
                    aria-valuenow={progress.current}
                    className="h-2 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className={`h-full rounded-full transition-all motion-reduce:transition-none ${
                        progress.completed
                          ? 'bg-primary'
                          : 'bg-amber-400'
                      }`}
                      style={{
                        width: `${progress.percent}%`,
                      }}
                    />
                  </div>

                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">
                      {progress.current.toLocaleString('ru-RU')}
                      {' / '}
                      {goal.target.toLocaleString('ru-RU')}
                    </span>

                    {progress.completed && (
                      <span className="font-semibold text-primary">
                        Выполнено
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {goalsCompleted === WEEKLY_GOALS.length && (
            <div className="grid justify-items-center gap-2 rounded-xl border border-amber-400/40 p-5 text-center">
              <Trophy className="size-10 text-amber-400" />

              <h3 className="font-bold text-amber-400">
                Экспедиция завершена!
              </h3>

              <p className="text-sm text-muted-foreground">
                Ваша команда выполнила все цели недели.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between border-t pt-5">
            <h3 className="flex items-center gap-2 font-bold">
              <Trophy className="size-5 text-amber-400" />
              Зал достижений
            </h3>

            <span className="text-sm text-muted-foreground">
              {achievementsCompleted}/{ACHIEVEMENTS.length}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ACHIEVEMENTS.map((achievement, index) => {
              const Icon = ACHIEVEMENT_ICONS[index];

              const progress = challengeProgress(
                achievement,
                data,
                data.achievements,
              );

              return (
                <article
                  key={achievement.id}
                  className={`relative grid content-start justify-items-center gap-2 rounded-xl border p-4 text-center ${
                    progress.completed
                      ? 'border-amber-400/40 bg-amber-400/5'
                      : 'bg-muted/10'
                  }`}
                >
                  <div className={`grid size-16 place-items-center rounded-xl ${
                    progress.completed
                      ? 'bg-amber-400/15'
                      : 'bg-muted'
                  }`}>
                    <Icon className={`size-9 ${
                      progress.completed
                        ? 'text-amber-400'
                        : 'text-muted-foreground'
                    }`} />
                  </div>

                  {progress.completed ? (
                    <CheckCircle className="absolute right-2 top-2 size-4 text-primary" />
                  ) : (
                    <Lock className="absolute right-2 top-2 size-4 text-muted-foreground" />
                  )}

                  <h4 className="text-sm font-bold">
                    {achievement.name}
                  </h4>

                  <p className="text-xs text-muted-foreground">
                    {achievement.description}
                  </p>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{
                        width: `${progress.percent}%`,
                      }}
                    />
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {progress.completed
                      ? 'Получено'
                      : `${Math.floor(progress.percent)}%`}
                  </p>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
