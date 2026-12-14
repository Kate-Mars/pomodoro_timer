import { useState } from 'react';
import {
  Trees, Hammer, CheckCircle,
  Lock, Trophy, ChevronDown,
} from 'lucide-react';

import { WorldScene } from '@/components/world/WorldScene';

import {
  PIECE_ORDER,
  PIECE_LABELS,
} from '@/lib/world';

import {
  getTeamIslandProgress,
  TEAM_ISLAND_THRESHOLDS,
} from '@/lib/teamIsland';

type Props = {
  xp: number;
};

export function TeamIsland({ xp }: Props) {
  const island = getTeamIslandProgress(xp);
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="panel grid gap-4 rounded-xl p-5">
      <div className="flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-lg bg-primary/15">
          <Trees className="size-7 text-primary" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">
            Остров команды
          </h2>

          <p className="text-xs text-muted-foreground">
            Строим вместе, минута за минутой
          </p>
        </div>

        <span className="font-bold text-primary">
          {island.percent}%
        </span>
      </div>

      <div
        className="relative overflow-hidden rounded-xl border"
        style={{
          background:
            'radial-gradient(ellipse at 50% 35%, #567d7180, #23343f 80%)',
        }}
      >
        <div className="aspect-square sm:aspect-[4/3] [&_.world-svg]:h-full [&_.world-svg]:w-full">
          <WorldScene
            biome="forest"
            progress={island.progress}
            time="day"
            weather="clear"
            effects={false}
            pose="resting"
            celebrating={false}
            stage={island.stage}
          />
        </div>

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-black/50 px-3 py-2 text-xs text-white">
          Общий остров
        </div>

        {island.completed && (
          <div className="absolute right-3 top-3 rounded-lg bg-black/50 p-2">
            <Trophy className="size-6 text-amber-400" />
          </div>
        )}
      </div>

      <div className="grid gap-2">
        <div className="flex justify-between text-sm font-semibold">
          <span>
            Построено {island.unlocked} из {PIECE_ORDER.length}
          </span>

          <span className="text-primary">
            {island.percent}%
          </span>
        </div>

        <div
          className="h-2.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Строительство командного острова"
          aria-valuemin={0}
          aria-valuemax={PIECE_ORDER.length}
          aria-valuenow={island.unlocked}
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-500 motion-reduce:transition-none"
            style={{ width: `${island.percent}%` }}
          />
        </div>
      </div>

      {island.completed ? (
        <div className="grid justify-items-center gap-2 rounded-xl border border-amber-400/40 p-5 text-center">
          <Trophy className="size-10 text-amber-400" />

          <h3 className="font-bold text-amber-400">
            Остров полностью построен!
          </h3>

          <p className="text-sm text-muted-foreground">
            Продолжайте заниматься вместе
            и повышать уровень команды.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 rounded-xl border bg-background/40 p-4">
          <div className="flex items-center gap-3">
            <Hammer className="size-7 text-amber-400" />

            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">
                Следующая постройка
              </p>

              <h3 className="font-bold">
                {island.nextName}
              </h3>
            </div>

            <span className="text-sm font-bold text-amber-400">
              {island.remainingXp} XP
            </span>
          </div>

          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Прогресс следующей постройки"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(island.nextPercent)}
          >
            <div
              className="h-full rounded-full bg-amber-400 transition-all motion-reduce:transition-none"
              style={{ width: `${island.nextPercent}%` }}
            />
          </div>

          <p className="text-xs text-muted-foreground">
            Осталось примерно {
              Math.ceil(island.remainingXp / 10)
            } мин. суммарной учёбы
          </p>
        </div>
      )}

      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="team-island-buildings"
        onClick={() => setExpanded(!expanded)}
        className="flex items-center justify-between rounded-lg border p-3 text-left text-sm font-semibold hover:bg-muted/30"
      >
        Все этапы строительства

        <ChevronDown
          className={`size-4 transition-transform motion-reduce:transition-none ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {expanded && (
        <div id="team-island-buildings" className="grid gap-2">
          {PIECE_ORDER.map((id, index) => {
            const threshold = TEAM_ISLAND_THRESHOLDS[index];
            const unlocked = island.xp >= threshold;
            const next = id === island.nextId;

            return (
              <div
                key={id}
                className={`flex items-center gap-3 rounded-lg border p-3 ${
                  next
                    ? 'border-amber-400/40 bg-amber-400/5'
                    : ''
                }`}
              >
                {unlocked ? (
                  <CheckCircle className="size-5 shrink-0 text-primary" />
                ) : next ? (
                  <Hammer className="size-5 shrink-0 text-amber-400" />
                ) : (
                  <Lock className="size-5 shrink-0 text-muted-foreground" />
                )}

                <p className="flex-1 text-sm font-medium">
                  {PIECE_LABELS[id]}
                </p>

                <span className="text-xs text-muted-foreground">
                  {threshold.toLocaleString('ru-RU')} XP
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
