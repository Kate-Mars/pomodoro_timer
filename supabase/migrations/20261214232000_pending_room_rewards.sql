begin;

create function public.get_pending_room_rewards()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  result jsonb;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'sessionId', s.id,
        'roomName', coalesce(r.name, 'Учебная сессия'),
        'durationMinutes', s.duration_minutes,
        'xp', s.duration_minutes::bigint * 10,
        'endedAt', s.ends_at
      )
      order by s.ends_at desc
    ),
    '[]'::jsonb
  )
  into result
  from public.study_room_session_members p
  join public.study_room_sessions s
    on s.id = p.session_id
  join public.study_team_members m
    on m.team_id = s.team_id
    and m.user_id = uid
  left join public.study_rooms r
    on r.id = s.room_id
  where p.user_id = uid
    and not p.claimed
    and not s.cancelled
    and s.ends_at <= clock_timestamp();

  return result;
end;
$$;

revoke all on function public.get_pending_room_rewards()
from public, anon, authenticated;

grant execute on function public.get_pending_room_rewards()
to authenticated;

notify pgrst, 'reload schema';

commit;
