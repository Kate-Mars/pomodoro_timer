import { supabase } from './supabase';

export type TeamMember = {
  userId: string;
  name: string;
  xp: number;
  weeklyXp: number;
  minutes: number;
  sessions: number;
  isMe: boolean;
  isOwner: boolean;
};

export type StudyTeam = {
  id: string;
  name: string;
  inviteCode: string | null;
  isOwner: boolean;
  xp: number;
  level: number;
  minutes: number;
  sessions: number;
  members: TeamMember[];
};

export type LeaderboardPeriod = 'week' | 'all';

async function rpc(
  name: string,
  args: Record<string, unknown> = {},
): Promise<unknown> {
  if (!supabase) {
    throw new Error('Supabase unavailable');
  }

  const { data, error } = await supabase
    .rpc(name, args)
    .abortSignal(AbortSignal.timeout(15000));

  if (error) throw error;

  return data;
}

export async function loadTeam(): Promise<StudyTeam | null> {
  const data = await rpc('get_study_team');

  return data as StudyTeam | null;
}

export async function createTeam(
  name: string,
  displayName: string,
): Promise<string> {
  return await rpc('create_study_team', {
    p_name: name.trim(),
    p_display_name: displayName.trim(),
  }) as string;
}

export async function joinTeam(
  code: string,
  displayName: string,
): Promise<string> {
  return await rpc('join_study_team', {
    p_invite_code: code.trim(),
    p_display_name: displayName.trim(),
  }) as string;
}

export function rankMembers(
  members: TeamMember[],
  period: LeaderboardPeriod,
): TeamMember[] {
  return [...members].sort((a, b) => {
    const difference = period === 'week'
      ? b.weeklyXp - a.weeklyXp
      : b.xp - a.xp;

    return difference ||
      a.name.localeCompare(b.name) ||
      a.userId.localeCompare(b.userId);
  });
}

export function teamProgress(xp: number) {
  return {
    level: Math.floor(xp / 1000) + 1,
    current: xp % 1000,
    target: 1000,
    percent: (xp % 1000) / 10,
  };
}

export function formatStudyTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return hours > 0
    ? `${hours} ч ${rest} мин`
    : `${rest} мин`;
}

export function teamError(error: unknown): string {
  const message =
    typeof error === 'object' &&
    error !== null &&
    'message' in error
      ? String(error.message)
      : '';

  if (message.includes('Already a team member')) {
    return 'Ты уже состоишь в команде.';
  }

  if (message.includes('Invalid invitation code') ||
      message.includes('invalid input syntax for type uuid')) {
    return 'Некорректный код приглашения.';
  }

  if (message.includes('Team is full')) {
    return 'В команде уже 20 участников.';
  }

  return 'Не удалось выполнить действие. Проверь подключение.';
}
