-- Add optional notes without rewriting or deleting existing sessions.
-- Apply AFTER 20261122190000_pomodoro_progress.sql in Supabase SQL Editor or CLI.
begin;

alter table public.pomodoro_sessions
  add column note text null
  constraint pomodoro_sessions_note_length check (note is null or char_length(note) <= 280);

-- Extend the existing RPC snapshot with a nullable field. Old rows return note = null.
create or replace function public.pomodoro_snapshot(p_user uuid) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'state', (select to_jsonb(s) - 'user_id' from public.pomodoro_state s where s.user_id = p_user),
    'stats', (select jsonb_build_object('completed', count(*), 'totalFocusMs', coalesce(sum(elapsed_ms), 0))
      from public.pomodoro_sessions where user_id = p_user and status = 'completed'),
    'byBiome', coalesce((select jsonb_object_agg(biome, total) from (
      select biome, count(*) as total from public.pomodoro_sessions
      where user_id = p_user and status = 'completed' group by biome
    ) counts), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'startedAt', started_at, 'endedAt', ended_at,
      'durationMinutes', duration_minutes, 'elapsedMs', elapsed_ms, 'biome', biome, 'status', status, 'note', note
    ) order by ended_at desc, id desc) from (
      select * from public.pomodoro_sessions where user_id = p_user
      order by ended_at desc, id desc limit 20
    ) recent), '[]'::jsonb)
  )
  where p_user = (select auth.uid());
$$;

-- Update only an existing completed session; do not create a second session or
-- increment aggregate counts. The state row lock serializes this with resets.
create function public.pomodoro_set_session_note(
  p_user uuid, p_session_id uuid, p_note text, p_generation integer
) returns jsonb
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  generation_now integer;
begin
  if auth.uid() is null or auth.uid() is distinct from p_user then
    raise exception 'Account mismatch' using errcode = '42501';
  end if;

  select generation into generation_now from public.pomodoro_state
    where user_id = p_user for update;
  if generation_now is null or p_generation is distinct from generation_now then
    return public.pomodoro_snapshot(p_user);
  end if;

  update public.pomodoro_sessions
    set note = nullif(btrim(p_note), '')
    where user_id = p_user and id = p_session_id and status = 'completed';

  return public.pomodoro_snapshot(p_user);
end;
$$;

revoke all on function public.pomodoro_set_session_note(uuid,uuid,text,integer)
  from public, anon, authenticated;
grant execute on function public.pomodoro_set_session_note(uuid,uuid,text,integer)
  to authenticated;
notify pgrst, 'reload schema';
commit;
