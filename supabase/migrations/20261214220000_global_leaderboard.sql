begin;

alter table public.study_teams
add column leaderboard_public boolean
not null default false;

create index study_teams_public_idx
on public.study_teams(id)
where leaderboard_public = true;


-- Настройка участия команды в рейтинге

create function public.set_team_visibility(
  p_public boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.study_teams
  set leaderboard_public = p_public
  where owner_id = auth.uid();

  if not found then
    raise exception 'Permission denied';
  end if;

  return p_public;
end;
$$;


-- Получение текущей настройки

create function public.get_team_visibility()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  visibility boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select t.leaderboard_public
  into visibility
  from public.study_teams t
  join public.study_team_members m
    on m.team_id = t.id
  where m.user_id = auth.uid();

  return coalesce(visibility, false);
end;
$$;


-- Глобальная таблица лидеров

create function public.get_global_leaderboard(
  p_period text default 'week'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  my_team uuid;
  week_start timestamptz;
  result jsonb;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  if p_period is null
     or p_period not in ('week', 'all') then
    raise exception 'Invalid leaderboard period';
  end if;

  select team_id into my_team
  from public.study_team_members
  where user_id = uid;

  week_start :=
    date_trunc('week', now() at time zone 'UTC')
    at time zone 'UTC';

  with stats as (
    select
      t.id,
      t.name,
      coalesce(sum(x.xp), 0)::bigint as total_xp,
      coalesce(
        sum(x.xp) filter (
          where x.earned_at >= week_start
        ),
        0
      )::bigint as weekly_xp,
      coalesce(sum(x.minutes), 0)::bigint as minutes,
      count(x.session_id) as sessions,
      (
        select count(*)
        from public.study_team_members m
        where m.team_id = t.id
      ) as members
    from public.study_teams t
    left join public.study_team_xp x
      on x.team_id = t.id
    where t.leaderboard_public = true
    group by t.id, t.name
  ),
  ranked as (
    select
      *,
      case
        when p_period = 'week' then weekly_xp
        else total_xp
      end as score,
      row_number() over (
        order by
          case
            when p_period = 'week' then weekly_xp
            else total_xp
          end desc,
          id
      ) as position
    from stats
  )
  select jsonb_build_object(
    'leaders',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', id,
            'name', name,
            'rank', position,
            'xp', score,
            'totalXp', total_xp,
            'weeklyXp', weekly_xp,
            'level', 1 + total_xp / 1000,
            'minutes', minutes,
            'sessions', sessions,
            'members', members,
            'isMine', coalesce(id = my_team, false)
          )
          order by position
        )
        from ranked
        where position <= 50
      ),
      '[]'::jsonb
    ),
    'myRank',
    (
      select position
      from ranked
      where id = my_team
    )
  )
  into result;

  return result;
end;
$$;


-- Ограничение доступа

revoke all on function
  public.set_team_visibility(boolean),
  public.get_team_visibility(),
  public.get_global_leaderboard(text)
from public, anon, authenticated;

grant execute on function
  public.set_team_visibility(boolean),
  public.get_team_visibility(),
  public.get_global_leaderboard(text)
to authenticated;

notify pgrst, 'reload schema';

commit;
