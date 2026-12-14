begin;

create or replace function public.start_room_session(p_room uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  room public.study_rooms%rowtype;
  v_session_id uuid;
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
  returning id into v_session_id;

  insert into public.study_room_session_members (
    session_id, user_id
  )
  select v_session_id, user_id
  from public.study_room_members
  where room_id = p_room;

  update public.study_rooms
  set active_session_id = v_session_id
  where id = p_room;

  update public.study_room_members
  set ready = false
  where room_id = p_room;

  return v_session_id;
end;
$$;

notify pgrst, 'reload schema';

commit;
