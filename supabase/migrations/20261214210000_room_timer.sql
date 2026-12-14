begin;

create table public.study_room_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.study_rooms(id) on delete set null,
  team_id uuid not null
    references public.study_teams(id) on delete cascade,
  duration_minutes integer not null
    check (duration_minutes between 1 and 120),
  started_at timestamptz not null,
  ends_at timestamptz not null,
  cancelled boolean not null default false,
  check (ends_at > started_at)
);

create table public.study_room_session_members (
  session_id uuid not null
    references public.study_room_sessions(id) on delete cascade,
  user_id uuid not null
    references auth.users(id) on delete cascade,
  claimed boolean not null default false,
  primary key (session_id, user_id)
);

alter table public.study_rooms
add column active_session_id uuid
references public.study_room_sessions(id)
on delete set null;

alter table public.study_room_sessions
enable row level security;

alter table public.study_room_session_members
enable row level security;

revoke all on public.study_room_sessions,
  public.study_room_session_members
from public, anon, authenticated;


-- Start a synchronized study session

create function public.start_room_session(p_room uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  room public.study_rooms%rowtype;
  session_id uuid;
  start_time timestamptz;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select * into room
  from public.study_rooms
  where id = p_room
    and owner_id = uid
  for update;

  if room.id is null then
    raise exception 'Permission denied';
  end if;

  if exists (
    select 1
    from public.study_room_sessions
    where id = room.active_session_id
      and ends_at > clock_timestamp()
      and not cancelled
  ) then
    raise exception 'Session already running';
  end if;

  if not exists (
    select 1 from public.study_room_members
    where room_id = p_room
  ) or exists (
    select 1 from public.study_room_members
    where room_id = p_room
      and not ready
  ) then
    raise exception 'Members are not ready';
  end if;

  start_time := clock_timestamp() + interval '5 seconds';

  insert into public.study_room_sessions (
    room_id, team_id, duration_minutes,
    started_at, ends_at
  )
  values (
    room.id,
    room.team_id,
    room.duration_minutes,
    start_time,
    start_time + make_interval(
      mins => room.duration_minutes
    )
  )
  returning id into session_id;

  insert into public.study_room_session_members (
    session_id, user_id
  )
  select session_id, user_id
  from public.study_room_members
  where room_id = p_room;

  update public.study_rooms
  set active_session_id = session_id
  where id = p_room;

  update public.study_room_members
  set ready = false
  where room_id = p_room;

  return session_id;
end;
$$;


-- Cancel a running session

create function public.cancel_room_session(p_room uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target_session uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select active_session_id into target_session
  from public.study_rooms
  where id = p_room
    and owner_id = uid
  for update;

  if target_session is null then
    return false;
  end if;

  update public.study_room_sessions
  set cancelled = true
  where id = target_session
    and ends_at > clock_timestamp()
    and not cancelled;

  return found;
end;
$$;


-- Claim earned XP after completion

create function public.claim_room_xp(p_session uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  session_data public.study_room_sessions%rowtype;
  reward bigint;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select * into session_data
  from public.study_room_sessions
  where id = p_session
  for update;

  if session_data.id is null
     or session_data.cancelled
     or session_data.ends_at > clock_timestamp()
  then
    raise exception 'Session is not completed';
  end if;

  if not exists (
    select 1
    from public.study_team_members
    where team_id = session_data.team_id
      and user_id = uid
  ) then
    raise exception 'Permission denied';
  end if;

  update public.study_room_session_members
  set claimed = true
  where session_id = p_session
    and user_id = uid
    and not claimed;

  if not found then
    return 0;
  end if;

  insert into public.study_team_xp (
    team_id,
    user_id,
    session_id,
    minutes,
    xp
  )
  values (
    session_data.team_id,
    uid,
    session_data.id,
    session_data.duration_minutes,
    session_data.duration_minutes::bigint * 10
  )
  on conflict (user_id, session_id) do nothing
  returning xp into reward;

  return coalesce(reward, 0);
end;
$$;


-- Current session and server time

create function public.get_room_timer(p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  session_data public.study_room_sessions%rowtype;
  participant public.study_room_session_members%rowtype;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.study_room_members
    where room_id = p_room
      and user_id = uid
  ) then
    raise exception 'Permission denied';
  end if;

  select s.* into session_data
  from public.study_room_sessions s
  join public.study_rooms r
    on r.active_session_id = s.id
  where r.id = p_room;

  if session_data.id is null then
    return null;
  end if;

  select * into participant
  from public.study_room_session_members
  where session_id = session_data.id
    and user_id = uid;

  return jsonb_build_object(
    'id', session_data.id,
    'startedAt', session_data.started_at,
    'endsAt', session_data.ends_at,
    'serverNow', clock_timestamp(),
    'durationMinutes', session_data.duration_minutes,
    'cancelled', session_data.cancelled,
    'participating', participant.user_id is not null,
    'claimed', coalesce(participant.claimed, false)
  );
end;
$$;


-- Prevent joining a running room

create or replace function public.join_study_room(p_room uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target_team uuid;
  active_id uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select r.team_id, r.active_session_id
  into target_team, active_id
  from public.study_rooms r
  join public.study_team_members m
    on m.team_id = r.team_id
  where r.id = p_room
    and m.user_id = uid
  for update of r;

  if target_team is null then
    raise exception 'Room unavailable';
  end if;

  if exists (
    select 1
    from public.study_room_members
    where room_id = p_room
      and user_id = uid
  ) then
    return true;
  end if;

  if exists (
    select 1
    from public.study_room_sessions
    where id = active_id
      and ends_at > clock_timestamp()
      and not cancelled
  ) then
    raise exception 'Session already running';
  end if;

  if exists (
    select 1
    from public.study_room_members
    where user_id = uid
  ) then
    raise exception 'Already in a room';
  end if;

  insert into public.study_room_members (
    room_id, team_id, user_id
  )
  values (p_room, target_team, uid);

  return true;
end;
$$;


-- Remove eligibility when leaving an unfinished session

create function public.forfeit_room_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.study_room_session_members p
  using public.study_room_sessions s
  where p.session_id = s.id
    and p.user_id = old.user_id
    and s.room_id = old.room_id
    and s.ends_at > clock_timestamp()
    and not p.claimed;

  return old;
end;
$$;

create trigger room_member_forfeit
before delete on public.study_room_members
for each row
execute function public.forfeit_room_session();


-- Access permissions

revoke all on function
  public.start_room_session(uuid),
  public.cancel_room_session(uuid),
  public.claim_room_xp(uuid),
  public.get_room_timer(uuid),
  public.forfeit_room_session()
from public, anon, authenticated;

grant execute on function
  public.start_room_session(uuid),
  public.cancel_room_session(uuid),
  public.claim_room_xp(uuid),
  public.get_room_timer(uuid)
to authenticated;

notify pgrst, 'reload schema';

commit;
