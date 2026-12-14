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

export type RoomMember = {
  userId: string;
  name: string;
  ready: boolean;
  isMe: boolean;
  isOwner: boolean;
};

export type StudyRoom = {
  id: string;
  name: string;
  durationMinutes: number;
  isOwner: boolean;
  members: RoomMember[];
};

export async function leaveTeam(): Promise<boolean> {
  return await rpc('leave_study_team') as boolean;
}

export async function removeTeamMember(
  userId: string,
): Promise<boolean> {
  return await rpc('remove_study_member', {
    p_user: userId,
  }) as boolean;
}

export async function rotateInvitation(): Promise<string> {
  return await rpc('rotate_team_invitation') as string;
}

export async function loadRooms(): Promise<StudyRoom[]> {
  return await rpc('get_study_rooms') as StudyRoom[];
}

export async function createRoom(
  name: string,
  duration: number,
): Promise<string> {
  return await rpc('create_study_room', {
    p_name: name.trim(),
    p_duration: duration,
  }) as string;
}

export async function joinRoom(
  roomId: string,
): Promise<boolean> {
  return await rpc('join_study_room', {
    p_room: roomId,
  }) as boolean;
}

export async function leaveRoom(): Promise<boolean> {
  return await rpc('leave_study_room') as boolean;
}

export async function setRoomReady(
  ready: boolean,
): Promise<boolean> {
  return await rpc('set_study_room_ready', {
    p_ready: ready,
  }) as boolean;
}

export type RoomTimerState = {
  id: string;
  startedAt: string;
  endsAt: string;
  serverNow: string;
  durationMinutes: number;
  cancelled: boolean;
  participating: boolean;
  claimed: boolean;
};

export async function loadRoomTimer(
  roomId: string,
): Promise<RoomTimerState | null> {
  return await rpc('get_room_timer', {
    p_room: roomId,
  }) as RoomTimerState | null;
}

export async function startRoomSession(
  roomId: string,
): Promise<string> {
  return await rpc('start_room_session', {
    p_room: roomId,
  }) as string;
}

export async function cancelRoomSession(
  roomId: string,
): Promise<boolean> {
  return await rpc('cancel_room_session', {
    p_room: roomId,
  }) as boolean;
}

export async function claimRoomXp(
  sessionId: string,
): Promise<number> {
  return Number(await rpc('claim_room_xp', {
    p_session: sessionId,
  }));
}

export type GlobalTeam = {
  id: string;
  name: string;
  rank: number;
  xp: number;
  totalXp: number;
  weeklyXp: number;
  level: number;
  minutes: number;
  sessions: number;
  members: number;
  isMine: boolean;
};

export type GlobalLeaderboard = {
  leaders: GlobalTeam[];
  myRank: number | null;
};

export async function loadGlobalLeaderboard(
  period: LeaderboardPeriod,
): Promise<GlobalLeaderboard> {
  return await rpc('get_global_leaderboard', {
    p_period: period,
  }) as GlobalLeaderboard;
}

export async function loadTeamVisibility(): Promise<boolean> {
  return await rpc('get_team_visibility') as boolean;
}

export async function setTeamVisibility(
  visibility: boolean,
): Promise<boolean> {
  return await rpc('set_team_visibility', {
    p_public: visibility,
  }) as boolean;
}

export type TeamChallengesData = {
  weekStart: string;
  weekEnd: string;
  totalXp: number;
  totalMinutes: number;
  totalSessions: number;
  totalMembers: number;
  weeklyXp: number;
  weeklyMinutes: number;
  weeklySessions: number;
  sharedSessions: number;
  achievements: string[];
  completedGoals: string[];
};

export async function loadTeamChallenges():
  Promise<TeamChallengesData | null> {
  const data = await rpc('get_team_challenges');
  return data as TeamChallengesData | null;
}

export type PendingRoomReward = {
  sessionId: string;
  roomName: string;
  durationMinutes: number;
  xp: number;
  endedAt: string;
};

export async function loadPendingRoomRewards():
  Promise<PendingRoomReward[]> {
  const data = await rpc('get_pending_room_rewards');
  return data as PendingRoomReward[];
}
