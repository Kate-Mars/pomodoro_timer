begin;

create table public.study_team_achievements (
  team_id uuid not null
    references public.study_teams(id) on delete cascade,
  achievement_id text not null,
  unlocked_at timestamptz not null default now(),

  primary key (team_id, achievement_id)
);

create table public.study_team_weekly_goals (
  team_id uuid not null
    references public.study_teams(id) on delete cascade,
  week_start timestamptz not null,
  goal_id text not null,
  completed_at timestamptz not null default now(),

  primary key (team_id, week_start, goal_id)
);

alter table public.study_team_achievements
enable row level security;

alter table public.study_team_weekly_goals
enable row level security;

revoke all on public.study_team_achievements,
  public.study_team_weekly_goals
from public, anon, authenticated;


-- Calculate and save team achievements

create function public.refresh_team_achievements(p_team uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  total_xp bigint;
  total_minutes bigint;
  total_sessions bigint;
  total_members bigint;
  weekly_xp bigint;
  weekly_minutes bigint;
  weekly_sessions bigint;
  shared_sessions bigint;
  week_start_at timestamptz;
begin
  if not exists (
    select 1 from public.study_teams
    where id = p_team
  ) then
    return;
  end if;

  week_start_at :=
    date_trunc('week', now() at time zone 'UTC')
    at time zone 'UTC';

  select
    coalesce(sum(xp), 0),
    coalesce(sum(minutes), 0),
    count(*),
    coalesce(sum(xp) filter (
      where earned_at >= week_start_at
    ), 0),
    coalesce(sum(minutes) filter (
      where earned_at >= week_start_at
    ), 0),
    count(*) filter (
      where earned_at >= week_start_at
    )
  into
    total_xp,
    total_minutes,
    total_sessions,
    weekly_xp,
    weekly_minutes,
    weekly_sessions
  from public.study_team_xp
  where team_id = p_team;

  select count(*) into total_members
  from public.study_team_members
  where team_id = p_team;

  select count(*) into shared_sessions
  from public.study_room_sessions s
  where s.team_id = p_team
    and not s.cancelled
    and s.ends_at >= week_start_at
    and s.ends_at <= clock_timestamp()
    and (
      select count(*)
      from public.study_room_session_members m
      where m.session_id = s.id
        and m.claimed
    ) >= 2;

  insert into public.study_team_achievements (
    team_id, achievement_id
  )
  select p_team, a.id
  from (
    values
      ('first_xp', total_xp >= 100),
      ('friendship', total_members >= 3),
      ('unstoppable', total_sessions >= 50),
      ('focus_masters', total_minutes >= 1500),
      ('architects', total_xp >= 15000),
      ('legends', total_xp >= 50000)
  ) as a(id, achieved)
  where a.achieved
  on conflict do nothing;

  insert into public.study_team_weekly_goals (
    team_id, week_start, goal_id
  )
  select p_team, week_start_at, g.id
  from (
    values
      ('weekly_first_step', weekly_sessions >= 5),
      ('weekly_minutes', weekly_minutes >= 300),
      ('weekly_sessions', weekly_sessions >= 20),
      ('weekly_xp', weekly_xp >= 5000),
      ('weekly_together', shared_sessions >= 3)
  ) as g(id, achieved)
  where g.achieved
  on conflict do nothing;
end;
$$;


-- Update achievements after new XP or a new member

create function public.on_team_progress_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.refresh_team_achievements(new.team_id);
  return new;
end;
$$;

create trigger team_achievement_xp
after insert on public.study_team_xp
for each row
execute function public.on_team_progress_changed();

create trigger team_achievement_member
after insert on public.study_team_members
for each row
execute function public.on_team_progress_changed();


-- Get achievement data for the current user's team

create function public.get_team_challenges()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_team uuid;
  week_start_at timestamptz;
  total_xp bigint;
  total_minutes bigint;
  total_sessions bigint;
  total_members bigint;
  weekly_xp bigint;
  weekly_minutes bigint;
  weekly_sessions bigint;
  shared_sessions bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select team_id into target_team
  from public.study_team_members
  where user_id = auth.uid();

  if target_team is null then
    return null;
  end if;

  perform public.refresh_team_achievements(target_team);

  week_start_at :=
    date_trunc('week', now() at time zone 'UTC')
    at time zone 'UTC';

  select
    coalesce(sum(xp), 0),
    coalesce(sum(minutes), 0),
    count(*),
    coalesce(sum(xp) filter (
      where earned_at >= week_start_at
    ), 0),
    coalesce(sum(minutes) filter (
      where earned_at >= week_start_at
    ), 0),
    count(*) filter (
      where earned_at >= week_start_at
    )
  into
    total_xp,
    total_minutes,
    total_sessions,
    weekly_xp,
    weekly_minutes,
    weekly_sessions
  from public.study_team_xp
  where team_id = target_team;

  select count(*) into total_members
  from public.study_team_members
  where team_id = target_team;

  select count(*) into shared_sessions
  from public.study_room_sessions s
  where s.team_id = target_team
    and not s.cancelled
    and s.ends_at >= week_start_at
    and s.ends_at <= clock_timestamp()
    and (
      select count(*)
      from public.study_room_session_members m
      where m.session_id = s.id
        and m.claimed
    ) >= 2;

  return jsonb_build_object(
    'weekStart', week_start_at,
    'weekEnd', week_start_at + interval '7 days',
    'totalXp', total_xp,
    'totalMinutes', total_minutes,
    'totalSessions', total_sessions,
    'totalMembers', total_members,
    'weeklyXp', weekly_xp,
    'weeklyMinutes', weekly_minutes,
    'weeklySessions', weekly_sessions,
    'sharedSessions', shared_sessions,

    'achievements', coalesce(
      (
        select jsonb_agg(achievement_id)
        from public.study_team_achievements
        where team_id = target_team
      ),
      '[]'::jsonb
    ),

    'completedGoals', coalesce(
      (
        select jsonb_agg(goal_id)
        from public.study_team_weekly_goals
        where team_id = target_team
          and week_start = week_start_at
      ),
      '[]'::jsonb
    )
  );
end;
$$;


-- Access permissions

revoke all on function
  public.refresh_team_achievements(uuid),
  public.on_team_progress_changed(),
  public.get_team_challenges()
from public, anon, authenticated;

grant execute on function
  public.get_team_challenges()
to authenticated;

notify pgrst, 'reload schema';

commit;
