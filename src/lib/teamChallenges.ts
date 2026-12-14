import type { TeamChallengesData } from './teams';

type Metric =
  | 'totalXp'
  | 'totalMinutes'
  | 'totalSessions'
  | 'totalMembers'
  | 'weeklyXp'
  | 'weeklyMinutes'
  | 'weeklySessions'
  | 'sharedSessions';

export type ChallengeDefinition = {
  id: string;
  name: string;
  description: string;
  metric: Metric;
  target: number;
};

export const WEEKLY_GOALS: ChallengeDefinition[] = [
  {
    id: 'weekly_first_step',
    name: 'Первый шаг',
    description: 'Завершить 5 учебных сессий',
    metric: 'weeklySessions',
    target: 5,
  },
  {
    id: 'weekly_minutes',
    name: 'Время знаний',
    description: 'Накопить 300 минут учёбы',
    metric: 'weeklyMinutes',
    target: 300,
  },
  {
    id: 'weekly_sessions',
    name: 'Продуктивная неделя',
    description: 'Завершить 20 учебных сессий',
    metric: 'weeklySessions',
    target: 20,
  },
  {
    id: 'weekly_xp',
    name: 'Сила команды',
    description: 'Заработать 5000 XP',
    metric: 'weeklyXp',
    target: 5000,
  },
  {
    id: 'weekly_together',
    name: 'Вместе веселее',
    description: 'Завершить 3 совместные сессии',
    metric: 'sharedSessions',
    target: 3,
  },
];

export const ACHIEVEMENTS: ChallengeDefinition[] = [
  {
    id: 'first_xp',
    name: 'Начало приключения',
    description: 'Заработать первые 100 XP',
    metric: 'totalXp',
    target: 100,
  },
  {
    id: 'friendship',
    name: 'Сила дружбы',
    description: 'Собрать команду из 3 участников',
    metric: 'totalMembers',
    target: 3,
  },
  {
    id: 'unstoppable',
    name: 'Неудержимые',
    description: 'Завершить 50 учебных сессий',
    metric: 'totalSessions',
    target: 50,
  },
  {
    id: 'focus_masters',
    name: 'Мастера концентрации',
    description: 'Накопить 25 часов учёбы',
    metric: 'totalMinutes',
    target: 1500,
  },
  {
    id: 'architects',
    name: 'Архитекторы мира',
    description: 'Полностью построить общий остров',
    metric: 'totalXp',
    target: 15000,
  },
  {
    id: 'legends',
    name: 'Легенды островов',
    description: 'Заработать 50 000 XP',
    metric: 'totalXp',
    target: 50000,
  },
];

export function challengeProgress(
  definition: ChallengeDefinition,
  data: TeamChallengesData,
  unlockedIds: string[],
) {
  const value = Number(data[definition.metric]);

  const current = Number.isFinite(value)
    ? Math.max(0, value)
    : 0;

  const completed = unlockedIds.includes(definition.id);

  return {
    current: completed
      ? definition.target
      : Math.min(current, definition.target),

    completed,

    percent: completed
      ? 100
      : Math.min(100, current / definition.target * 100),
  };
}
