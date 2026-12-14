begin;

create extension if not exists btree_gist;

create table public.study_xp_intervals (
  user_id uuid not null
    references auth.users(id) on delete cascade,

  session_id uuid not null,

  study_period tstzrange not null,

  primary key (user_id, session_id),

  exclude using gist (
    user_id with =,
    study_period with &&
  )
);

alter table public.study_xp_intervals
enable row level security;

revoke all on public.study_xp_intervals
from public, anon, authenticated;


-- Normalize timestamps from personal sessions.

create function public.study_timestamp(p_value text)
returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  numeric_value numeric;
begin
  if p_value is null then
    return null;
  end if;

  if p_value ~ '^[0-9]+(\.[0-9]+)?$' then
    numeric_value := p_value::numeric;

    if numeric_value > 100000000000 then
      numeric_value := numeric_value / 1000;
    end if;

    return to_timestamp(numeric_value::double precision);
  end if;

  return p_value::timestamptz;
end;
$$;


-- Register the time interval before awarding XP.

create function public.guard_team_xp_overlap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  start_time timestamptz;
  end_time timestamptz;
begin
  -- Multiplayer session.

  select s.started_at, s.ends_at
  into start_time, end_time
  from public.study_room_sessions s
  where s.id = new.session_id
    and s.team_id = new.team_id;

  -- Personal Pomodoro session.

  if start_time is null then
    select
      public.study_timestamp(p.started_at::text),
      public.study_timestamp(p.ended_at::text)
    into start_time, end_time
    from public.pomodoro_sessions p
    where p.id::text = new.session_id::text
      and p.user_id = new.user_id;
  end if;

  if start_time is null
     or end_time is null
     or end_time <= start_time then
    return null;
  end if;

  if end_time > clock_timestamp() + interval '30 seconds' then
    return null;
  end if;

  if end_time - start_time <
     make_interval(mins => new.minutes) - interval '1 second'
  then
    return null;
  end if;

  begin
    insert into public.study_xp_intervals (
      user_id,
      session_id,
      study_period
    )
    values (
      new.user_id,
      new.session_id,
      tstzrange(start_time, end_time, '[)')
    );

  exception
    when exclusion_violation or unique_violation then
      return null;
  end;

  return new;
end;
$$;

create trigger guard_team_xp_before_insert
before insert on public.study_team_xp
for each row
execute function public.guard_team_xp_overlap();

revoke all on function
  public.study_timestamp(text),
  public.guard_team_xp_overlap()
from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
