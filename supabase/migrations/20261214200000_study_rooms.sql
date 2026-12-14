begin;

-- Управление командой

create function public.leave_study_team()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target_team uuid;
  current_owner uuid;
  next_owner uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select t.id, t.owner_id
  into target_team, current_owner
  from public.study_teams t
  join public.study_team_members m
    on m.team_id = t.id
  where m.user_id = uid
  for update of t;

  if target_team is null then
    return false;
  end if;

  delete from public.study_team_members
  where team_id = target_team
    and user_id = uid;

  select user_id into next_owner
  from public.study_team_members
  where team_id = target_team
  order by joined_at, user_id
  limit 1;

  if next_owner is null then
    delete from public.study_teams
    where id = target_team;

  elsif current_owner = uid then
    update public.study_teams
    set owner_id = next_owner
    where id = target_team;
  end if;

  return true;
end;
$$;


create function public.remove_study_member(p_user uuid)
returns boolean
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

  select id into target_team
  from public.study_teams
  where owner_id = uid
  for update;

  if target_team is null or p_user = uid then
    raise exception 'Permission denied';
  end if;

  delete from public.study_team_members
  where team_id = target_team
    and user_id = p_user;

  return found;
end;
$$;


create function public.rotate_team_invitation()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_code uuid := gen_random_uuid();
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  update public.study_teams
  set invite_code = new_code
  where owner_id = uid;

  if not found then
    raise exception 'Permission denied';
  end if;

  return new_code;
end;
$$;


-- Комнаты совместной учёбы

create table public.study_rooms (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null
    references public.study_teams(id) on delete cascade,
  owner_id uuid not null,
  name text not null
    check (char_length(trim(name)) between 2 and 40),
  duration_minutes integer not null default 25
    check (duration_minutes between 1 and 120),
  created_at timestamptz not null default now(),

  foreign key (team_id, owner_id)
    references public.study_team_members(team_id, user_id)
    on delete cascade,

  unique (id, team_id)
);

create table public.study_room_members (
  room_id uuid not null,
  team_id uuid not null,
  user_id uuid not null,
  joined_at timestamptz not null default now(),
  ready boolean not null default false,

  primary key (room_id, user_id),
  unique (user_id),

  foreign key (room_id, team_id)
    references public.study_rooms(id, team_id)
    on delete cascade,

  foreign key (team_id, user_id)
    references public.study_team_members(team_id, user_id)
    on delete cascade
);

create index study_rooms_team_idx
on public.study_rooms(team_id);

alter table public.study_rooms
enable row level security;

alter table public.study_room_members
enable row level security;

revoke all on public.study_rooms,
  public.study_room_members
from public, anon, authenticated;


-- Создание комнаты

create function public.create_study_room(
  p_name text,
  p_duration integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target_team uuid;
  new_room uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select t.id into target_team
  from public.study_teams t
  join public.study_team_members m
    on m.team_id = t.id
  where m.user_id = uid
  for update of t;

  if target_team is null then
    raise exception 'Team membership required';
  end if;

  if exists (
    select 1
    from public.study_room_members
    where user_id = uid
  ) then
    raise exception 'Already in a room';
  end if;

  if (
    select count(*)
    from public.study_rooms
    where team_id = target_team
  ) >= 10 then
    raise exception 'Room limit reached';
  end if;

  insert into public.study_rooms (
    team_id, owner_id, name, duration_minutes
  )
  values (
    target_team, uid, trim(p_name), p_duration
  )
  returning id into new_room;

  insert into public.study_room_members (
    room_id, team_id, user_id
  )
  values (new_room, target_team, uid);

  return new_room;
end;
$$;


-- Вход в комнату

create function public.join_study_room(p_room uuid)
returns boolean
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

  select r.team_id into target_team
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
    where user_id = uid
      and room_id <> p_room
  ) then
    raise exception 'Already in a room';
  end if;

  insert into public.study_room_members (
    room_id, team_id, user_id
  )
  values (p_room, target_team, uid)
  on conflict (room_id, user_id) do nothing;

  return true;
end;
$$;


-- Выход из комнаты

create function public.leave_study_room()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target_room uuid;
  current_owner uuid;
  next_owner uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select r.id, r.owner_id
  into target_room, current_owner
  from public.study_rooms r
  join public.study_room_members m
    on m.room_id = r.id
  where m.user_id = uid
  for update of r;

  if target_room is null then
    return false;
  end if;

  delete from public.study_room_members
  where room_id = target_room
    and user_id = uid;

  select user_id into next_owner
  from public.study_room_members
  where room_id = target_room
  order by joined_at, user_id
  limit 1;

  if next_owner is null then
    delete from public.study_rooms
    where id = target_room;

  elsif current_owner = uid then
    update public.study_rooms
    set owner_id = next_owner
    where id = target_room;
  end if;

  return true;
end;
$$;


-- Готовность к учебной сессии

create function public.set_study_room_ready(p_ready boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.study_room_members
  set ready = p_ready
  where user_id = auth.uid();

  return found;
end;
$$;


-- Список комнат и участников

create function public.get_study_rooms()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target_team uuid;
  result jsonb;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select team_id into target_team
  from public.study_team_members
  where user_id = uid;

  if target_team is null then
    return '[]'::jsonb;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'name', r.name,
        'durationMinutes', r.duration_minutes,
        'isOwner', r.owner_id = uid,
        'members', coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'userId', rm.user_id,
                'name', tm.display_name,
                'ready', rm.ready,
                'isMe', rm.user_id = uid,
                'isOwner', rm.user_id = r.owner_id
              )
              order by rm.joined_at, rm.user_id
            )
            from public.study_room_members rm
            join public.study_team_members tm
              on tm.user_id = rm.user_id
              and tm.team_id = rm.team_id
            where rm.room_id = r.id
          ),
          '[]'::jsonb
        )
      )
      order by r.created_at, r.id
    ),
    '[]'::jsonb
  )
  into result
  from public.study_rooms r
  where r.team_id = target_team;

  return result;
end;
$$;


-- Права доступа

revoke all on function
  public.leave_study_team(),
  public.remove_study_member(uuid),
  public.rotate_team_invitation(),
  public.create_study_room(text, integer),
  public.join_study_room(uuid),
  public.leave_study_room(),
  public.set_study_room_ready(boolean),
  public.get_study_rooms()
from public, anon, authenticated;

grant execute on function
  public.leave_study_team(),
  public.remove_study_member(uuid),
  public.rotate_team_invitation(),
  public.create_study_room(text, integer),
  public.join_study_room(uuid),
  public.leave_study_room(),
  public.set_study_room_ready(boolean),
  public.get_study_rooms()
to authenticated;

notify pgrst, 'reload schema';

commit;
