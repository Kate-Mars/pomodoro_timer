begin;

create table public.study_teams (
  id uuid primary key default gen_random_uuid(),
  name text not null
    check (char_length(trim(name)) between 2 and 40),
  owner_id uuid references auth.users(id) on delete set null,
  invite_code uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.study_team_members (
  team_id uuid not null
    references public.study_teams(id) on delete cascade,
  user_id uuid not null
    references auth.users(id) on delete cascade,
  display_name text not null
    check (char_length(trim(display_name)) between 1 and 30),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id),
  unique (user_id)
);

create table public.study_team_xp (
  team_id uuid not null
    references public.study_teams(id) on delete cascade,
  user_id uuid not null
    references auth.users(id) on delete cascade,
  session_id uuid not null,
  minutes integer not null check (minutes > 0),
  xp bigint not null check (xp > 0),
  earned_at timestamptz not null default now(),
  primary key (user_id, session_id)
);

create index study_team_xp_team_date_idx
on public.study_team_xp (team_id, earned_at);

create index study_team_xp_member_idx
on public.study_team_xp (team_id, user_id);

alter table public.study_teams
enable row level security;

alter table public.study_team_members
enable row level security;

alter table public.study_team_xp
enable row level security;

revoke all on public.study_teams,
  public.study_team_members,
  public.study_team_xp
from public, anon, authenticated;


-- Create a new team

create function public.create_study_team(
  p_name text,
  p_display_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_team uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  if exists (
    select 1
    from public.study_team_members
    where user_id = uid
  ) then
    raise exception 'Already a team member';
  end if;

  insert into public.study_teams (name, owner_id)
  values (trim(p_name), uid)
  returning id into new_team;

  insert into public.study_team_members (
    team_id, user_id, display_name
  )
  values (
    new_team, uid, trim(p_display_name)
  );

  return new_team;
end;
$$;


-- Join a team using an invitation code

create function public.join_study_team(
  p_invite_code uuid,
  p_display_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target_team uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  if exists (
    select 1
    from public.study_team_members
    where user_id = uid
  ) then
    raise exception 'Already a team member';
  end if;

  select id into target_team
  from public.study_teams
  where invite_code = p_invite_code
  for update;

  if target_team is null then
    raise exception 'Invalid invitation code';
  end if;

  if (
    select count(*)
    from public.study_team_members
    where team_id = target_team
  ) >= 20 then
    raise exception 'Team is full';
  end if;

  insert into public.study_team_members (
    team_id, user_id, display_name
  )
  values (
    target_team, uid, trim(p_display_name)
  );

  return target_team;
end;
$$;


-- Award XP automatically after a completed session

create function public.reward_team_xp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_team uuid;
begin
  if new.status <> 'completed'
     or new.duration_minutes <= 0 then
    return new;
  end if;

  select team_id into target_team
  from public.study_team_members
  where user_id = new.user_id;

  if target_team is null then
    return new;
  end if;

  insert into public.study_team_xp (
    team_id,
    user_id,
    session_id,
    minutes,
    xp
  )
  values (
    target_team,
    new.user_id,
    new.id,
    new.duration_minutes,
    new.duration_minutes::bigint * 10
  )
  on conflict (user_id, session_id) do nothing;

  return new;
end;
$$;

create trigger study_team_session_reward
after insert on public.pomodoro_sessions
for each row
execute function public.reward_team_xp();


-- Retrieve team information and leaderboard

create function public.get_study_team()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  current_team public.study_teams%rowtype;
  total_xp bigint;
  total_minutes bigint;
  total_sessions bigint;
  members_json jsonb;
  week_start timestamptz;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select t.* into current_team
  from public.study_teams t
  join public.study_team_members m
    on m.team_id = t.id
  where m.user_id = uid;

  if current_team.id is null then
    return null;
  end if;

  week_start :=
    date_trunc('week', now() at time zone 'UTC')
    at time zone 'UTC';

  select
    coalesce(sum(xp), 0),
    coalesce(sum(minutes), 0),
    count(*)
  into
    total_xp,
    total_minutes,
    total_sessions
  from public.study_team_xp
  where team_id = current_team.id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'userId', member_data.user_id,
        'name', member_data.display_name,
        'xp', member_data.xp,
        'weeklyXp', member_data.weekly_xp,
        'minutes', member_data.minutes,
        'sessions', member_data.sessions,
        'isMe', member_data.user_id = uid,
        'isOwner',
          member_data.user_id = current_team.owner_id
      )
      order by member_data.xp desc,
               member_data.display_name,
               member_data.user_id
    ),
    '[]'::jsonb
  )
  into members_json
  from (
    select
      m.user_id,
      m.display_name,
      coalesce(sum(x.xp), 0) as xp,
      coalesce(
        sum(x.xp) filter (
          where x.earned_at >= week_start
        ),
        0
      ) as weekly_xp,
      coalesce(sum(x.minutes), 0) as minutes,
      count(x.session_id) as sessions
    from public.study_team_members m
    left join public.study_team_xp x
      on x.team_id = m.team_id
      and x.user_id = m.user_id
    where m.team_id = current_team.id
    group by m.user_id, m.display_name
  ) member_data;

  return jsonb_build_object(
    'id', current_team.id,
    'name', current_team.name,
    'inviteCode',
      case
        when current_team.owner_id = uid
        then current_team.invite_code
        else null
      end,
    'isOwner', current_team.owner_id = uid,
    'xp', total_xp,
    'level', 1 + total_xp / 1000,
    'minutes', total_minutes,
    'sessions', total_sessions,
    'members', members_json
  );
end;
$$;


-- Restrict direct access to database functions

revoke all on function
  public.create_study_team(text, text)
from public, anon, authenticated;

revoke all on function
  public.join_study_team(uuid, text)
from public, anon, authenticated;

revoke all on function
  public.reward_team_xp()
from public, anon, authenticated;

revoke all on function
  public.get_study_team()
from public, anon, authenticated;

grant execute on function
  public.create_study_team(text, text)
to authenticated;

grant execute on function
  public.join_study_team(uuid, text)
to authenticated;

grant execute on function
  public.get_study_team()
to authenticated;

notify pgrst, 'reload schema';

commit;
