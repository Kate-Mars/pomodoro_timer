begin;

-- Temporary test users

insert into auth.users (
  id, email, aud, role, created_at, updated_at
)
values
(
  'fa000000-0000-4000-8000-000000000001',
  'team-test-a@example.invalid',
  'authenticated', 'authenticated', now(), now()
),
(
  'fa000000-0000-4000-8000-000000000002',
  'team-test-b@example.invalid',
  'authenticated', 'authenticated', now(), now()
),
(
  'fa000000-0000-4000-8000-000000000003',
  'team-test-c@example.invalid',
  'authenticated', 'authenticated', now(), now()
);

-- Test context







set local role authenticated;

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000001',
  true
);

-- TEST 1: Team creation

do $$
declare
  created_team uuid;
  result jsonb;
begin
  created_team := public.create_study_team(
    'Integration Test Team',
    'Tester A'
  );

  result := public.get_study_team();

  assert result->>'id' = created_team::text,
    'Team creation failed';

  assert (result->>'isOwner')::boolean,
    'Creator is not the owner';

  assert jsonb_array_length(result->'members') = 1,
    'Incorrect member count';

  perform set_config('test.team_id', created_team::text, true);
  perform set_config('test.invite_code', result->>'inviteCode', true);

  raise notice 'PASS 01: Team creation';
end;
$$;


-- TEST 2: Joining by invitation

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000002',
  true
);

do $$
declare
  code uuid;
  result jsonb;
begin
  code := current_setting('test.invite_code')::uuid;

  perform public.join_study_team(code, 'Tester B');

  result := public.get_study_team();

  assert jsonb_array_length(result->'members') = 2,
    'Member was not added';

  assert not (result->>'isOwner')::boolean,
    'Member has owner permissions';

  assert result->>'inviteCode' is null,
    'Invitation leaked to ordinary member';

  raise notice 'PASS 02: Join by invitation';
end;
$$;


-- TEST 3: Member cannot change visibility

do $$
declare
  denied boolean := false;
begin
  begin
    perform public.set_team_visibility(true);
  exception when others then
    denied := sqlerrm = 'Permission denied';
  end;

  assert denied, 'Member changed team visibility';

  raise notice 'PASS 03: Owner permission check';
end;
$$;


-- TEST 4: Member cannot remove owner

do $$
declare
  denied boolean := false;
begin
  begin
    perform public.remove_study_member(
      'fa000000-0000-4000-8000-000000000001'
    );
  exception when others then
    denied := sqlerrm = 'Permission denied';
  end;

  assert denied, 'Member removed owner';

  raise notice 'PASS 04: Member management protection';
end;
$$;


-- TEST 5: Stranger cannot read team

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000003',
  true
);

do $$
begin
  assert public.get_study_team() is null,
    'Stranger accessed team';

  assert public.get_study_rooms() = '[]'::jsonb,
    'Stranger accessed rooms';

  assert public.get_team_challenges() is null,
    'Stranger accessed achievements';

  raise notice 'PASS 05: Team isolation';
end;
$$;


-- TEST 6: Private team is hidden

do $$
declare
  result jsonb;
  target uuid;
begin
  target := current_setting('test.team_id')::uuid;

  result := public.get_global_leaderboard('all');

  assert not exists (
    select 1
    from jsonb_array_elements(result->'leaders') e
    where e->>'id' = target::text
  ), 'Private team leaked into leaderboard';

  raise notice 'PASS 06: Leaderboard privacy';
end;
$$;


-- TEST 7: Direct XP manipulation is forbidden

do $$
declare
  denied boolean := false;
begin
  begin
    execute 'select count(*) from public.study_team_xp';
  exception when insufficient_privilege then
    denied := true;
  end;

  assert denied, 'Direct access to XP table';

  raise notice 'PASS 07: Direct table access denied';
end;
$$;


-- TEST 8: Owner creates room

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000001',
  true
);

do $$
declare
  created_room uuid;
begin
  created_room := public.create_study_room(
    'Integration Room', 1
  );

  perform set_config('test.room_id', created_room::text, true);

  assert jsonb_array_length(public.get_study_rooms()) = 1,
    'Room creation failed';

  raise notice 'PASS 08: Room creation';
end;
$$;


-- TEST 9: Stranger cannot enter the room

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000003',
  true
);

do $$
declare
  target uuid;
  denied boolean := false;
begin
  target := current_setting('test.room_id')::uuid;

  begin
    perform public.join_study_room(target);
  exception when others then
    denied := sqlerrm = 'Room unavailable';
  end;

  assert denied, 'Stranger joined private room';

  raise notice 'PASS 09: Room isolation';
end;
$$;


-- TEST 10: Team member joins room

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000002',
  true
);

do $$
declare
  target uuid;
begin
  target := current_setting('test.room_id')::uuid;

  assert public.join_study_room(target),
    'Member could not join room';

  assert public.set_study_room_ready(true),
    'Ready status failed';

  raise notice 'PASS 10: Join room and ready status';
end;
$$;


-- TEST 11: Ordinary member cannot start timer

do $$
declare
  target uuid;
  denied boolean := false;
begin
  target := current_setting('test.room_id')::uuid;

  begin
    perform public.start_room_session(target);
  exception when others then
    denied := sqlerrm = 'Permission denied';
  end;

  assert denied, 'Member started timer';

  raise notice 'PASS 11: Timer permissions';
end;
$$;


-- TEST 12: Owner cannot start before everyone is ready

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000001',
  true
);

do $$
declare
  target uuid;
  denied boolean := false;
begin
  target := current_setting('test.room_id')::uuid;

  begin
    perform public.start_room_session(target);
  exception when others then
    denied := sqlerrm = 'Members are not ready';
  end;

  assert denied, 'Session started too early';

  raise notice 'PASS 12: Ready check';
end;
$$;


-- TEST 13: Synchronized session starts

do $$
declare
  target uuid;
  new_session uuid;
  result jsonb;
begin
  target := current_setting('test.room_id')::uuid;

  perform public.set_study_room_ready(true);

  new_session := public.start_room_session(target);

  perform set_config('test.session_id', new_session::text, true);

  result := public.get_room_timer(target);

  assert result->>'id' = new_session::text,
    'Timer state mismatch';

  assert (result->>'participating')::boolean,
    'Participant missing';

  raise notice 'PASS 13: Synchronized timer';
end;
$$;


-- TEST 14: Cannot claim XP before completion

do $$
declare
  target uuid;
  denied boolean := false;
begin
  target := current_setting('test.session_id')::uuid;

  begin
    perform public.claim_room_xp(target);
  exception when others then
    denied := sqlerrm = 'Session is not completed';
  end;

  assert denied, 'Early XP claim succeeded';

  raise notice 'PASS 14: Early reward protection';
end;
$$;


-- Simulate elapsed server time

reset role;

update public.study_room_sessions
set started_at = clock_timestamp() - interval '70 seconds',
    ends_at = clock_timestamp() - interval '10 seconds'
where id = (
  select current_setting('test.session_id')::uuid
);

set local role authenticated;


-- TEST 15: Successful XP claim

do $$
declare
  target uuid;
begin
  target := current_setting('test.session_id')::uuid;

  assert public.claim_room_xp(target) = 10,
    'Incorrect reward';

  raise notice 'PASS 15: Correct XP reward';
end;
$$;


-- TEST 16: Duplicate claim gives no reward

do $$
declare
  target uuid;
begin
  target := current_setting('test.session_id')::uuid;

  assert public.claim_room_xp(target) = 0,
    'Duplicate reward granted';

  raise notice 'PASS 16: Duplicate reward protection';
end;
$$;


-- TEST 17: Second participant receives XP

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000002',
  true
);

do $$
declare
  target uuid;
  result jsonb;
begin
  target := current_setting('test.session_id')::uuid;

  assert public.claim_room_xp(target) = 10,
    'Second participant reward failed';

  result := public.get_study_team();

  assert (result->>'xp')::bigint = 20,
    'Incorrect total team XP';

  assert (result->>'minutes')::bigint = 2,
    'Incorrect total study time';

  raise notice 'PASS 17: Shared team experience';
end;
$$;


-- TEST 18: Shared session counted once

do $$
declare
  result jsonb;
begin
  result := public.get_team_challenges();

  assert (result->>'sharedSessions')::bigint = 1,
    'Incorrect shared session count';

  raise notice 'PASS 18: Shared challenge progress';
end;
$$;


-- TEST 19: Stranger cannot claim completed reward

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000003',
  true
);

do $$
declare
  target uuid;
  denied boolean := false;
begin
  target := current_setting('test.session_id')::uuid;

  begin
    perform public.claim_room_xp(target);
  exception when others then
    denied := sqlerrm = 'Permission denied';
  end;

  assert denied, 'Stranger claimed XP';

  raise notice 'PASS 19: Reward isolation';
end;
$$;


-- TEST 20: Owner publishes team

select set_config(
  'request.jwt.claim.sub',
  'fa000000-0000-4000-8000-000000000001',
  true
);

do $$
declare
  result jsonb;
begin
  assert public.set_team_visibility(true),
    'Could not publish team';

  result := public.get_global_leaderboard('all');

  assert result->>'myRank' is not null,
    'Published team has no rank';

  assert not public.set_team_visibility(false),
    'Could not hide team';

  raise notice 'PASS 20: Leaderboard visibility';
end;
$$;

reset role;

select 'ALL 20 TEAM TESTS PASSED' as result;

rollback;
