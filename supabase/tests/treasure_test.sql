begin;

-- Temporary test accounts
insert into auth.users (id, aud, role, email, created_at, updated_at)
values
(
  '11111111-1111-4111-8111-111111111111',
  'authenticated',
  'authenticated',
  'treasure-test-a@example.invalid',
  now(),
  now()
),
(
  '22222222-2222-4222-8222-222222222222',
  'authenticated',
  'authenticated',
  'treasure-test-b@example.invalid',
  now(),
  now()
);

set local role authenticated;

select set_config(
  'request.jwt.claim.sub',
  '11111111-1111-4111-8111-111111111111',
  true
);

do $$
declare
  uid uuid := auth.uid();
  balance integer;
begin
  insert into public.pomodoro_sessions (
    user_id, id, started_at, ended_at,
    duration_minutes, elapsed_ms, biome, status
  )
  values
  (
    uid,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    now() - interval '1 minute',
    now(),
    1, 60000, 'meadow', 'completed'
  ),
  (
    uid,
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    now() - interval '25 minutes',
    now(),
    25, 1500000, 'meadow', 'completed'
  ),
  (
    uid,
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    now() - interval '10 seconds',
    now(),
    25, 10000, 'meadow', 'aborted'
  );

  if (
    select reward from public.treasure_chests
    where session_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) is distinct from 30 then
    raise exception 'FAIL: minute session reward';
  end if;

  raise notice 'PASS: minute session reward';

  if (
    select reward from public.treasure_chests
    where session_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  ) is distinct from 100 then
    raise exception 'FAIL: 25-minute session reward';
  end if;

  raise notice 'PASS: 25-minute session reward';

  if exists (
    select 1 from public.treasure_chests
    where session_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
  ) then
    raise exception 'FAIL: aborted session reward';
  end if;

  raise notice 'PASS: aborted session has no reward';

  if public.open_treasure_chest(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) is distinct from 30 then
    raise exception 'FAIL: open chest';
  end if;

  raise notice 'PASS: chest opening';

  if public.open_treasure_chest(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ) is distinct from 0 then
    raise exception 'FAIL: repeated chest opening';
  end if;

  raise notice 'PASS: repeated opening gives no reward';

  if public.buy_treasure_island('golden')
    is distinct from false then
    raise exception 'FAIL: insufficient funds';
  end if;

  raise notice 'PASS: insufficient funds';

  if public.select_treasure_island('moon')
    is distinct from false then
    raise exception 'FAIL: select unowned island';
  end if;

  raise notice 'PASS: unowned island cannot be selected';

  if public.buy_treasure_island('crystal')
    is distinct from true then
    raise exception 'FAIL: purchase';
  end if;

  select coins into balance
  from public.treasure_wallets
  where user_id = uid;

  if balance is distinct from 0 then
    raise exception 'FAIL: incorrect balance after purchase';
  end if;

  raise notice 'PASS: purchase and balance';

  if public.buy_treasure_island('crystal')
    is distinct from true then
    raise exception 'FAIL: repeated purchase';
  end if;

  select coins into balance
  from public.treasure_wallets
  where user_id = uid;

  if balance is distinct from 0 then
    raise exception 'FAIL: repeated purchase charged coins';
  end if;

  raise notice 'PASS: repeated purchase is idempotent';

  if public.select_treasure_island('crystal')
    is distinct from true then
    raise exception 'FAIL: select purchased island';
  end if;

  if (
    select selected_island
    from public.treasure_wallets
    where user_id = uid
  ) is distinct from 'crystal' then
    raise exception 'FAIL: selected island not persisted';
  end if;

  raise notice 'PASS: purchased island selection';

  if public.select_treasure_island(null)
    is distinct from true then
    raise exception 'FAIL: restore default appearance';
  end if;

  if (
    select selected_island
    from public.treasure_wallets
    where user_id = uid
  ) is not null then
    raise exception 'FAIL: default appearance not restored';
  end if;

  raise notice 'PASS: restore default appearance';

  begin
    update public.treasure_wallets
    set coins = 999999
    where user_id = uid;

    raise exception 'FAIL: direct wallet modification allowed';
  exception
    when insufficient_privilege then
      raise notice 'PASS: direct wallet modification denied';
  end;
end;
$$;

-- Switch to another authenticated account
select set_config(
  'request.jwt.claim.sub',
  '22222222-2222-4222-8222-222222222222',
  true
);

do $$
begin
  if exists (select 1 from public.treasure_wallets) then
    raise exception 'FAIL: wallet isolation';
  end if;

  if exists (select 1 from public.treasure_chests) then
    raise exception 'FAIL: chest isolation';
  end if;

  if exists (select 1 from public.treasure_purchases) then
    raise exception 'FAIL: purchase isolation';
  end if;

  if public.open_treasure_chest(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  ) is distinct from 0 then
    raise exception 'FAIL: foreign chest access';
  end if;

  if public.select_treasure_island('crystal')
    is distinct from false then
    raise exception 'FAIL: foreign purchase access';
  end if;

  raise notice 'PASS: account isolation';
end;
$$;

reset role;

select 'ALL TREASURE TESTS PASSED' as result;

rollback;
