begin;

insert into auth.users (
  id, email, aud, role, created_at, updated_at
)
values (
  'fb000000-0000-4000-8000-000000000001',
  'xp-overlap@example.invalid',
  'authenticated',
  'authenticated',
  now(),
  now()
);

do $$
declare
  uid uuid := 'fb000000-0000-4000-8000-000000000001';
  denied boolean := false;
begin
  insert into public.study_xp_intervals
  values (
    uid,
    gen_random_uuid(),
    tstzrange(
      '2026-12-01 10:00:00+00',
      '2026-12-01 10:25:00+00',
      '[)'
    )
  );

  begin
    insert into public.study_xp_intervals
    values (
      uid,
      gen_random_uuid(),
      tstzrange(
        '2026-12-01 10:10:00+00',
        '2026-12-01 10:35:00+00',
        '[)'
      )
    );
  exception when exclusion_violation then
    denied := true;
  end;

  assert denied, 'Overlapping XP interval was accepted';

  raise notice 'PASS: Overlapping sessions blocked';

  insert into public.study_xp_intervals
  values (
    uid,
    gen_random_uuid(),
    tstzrange(
      '2026-12-01 10:25:00+00',
      '2026-12-01 10:50:00+00',
      '[)'
    )
  );

  assert (
    select count(*)
    from public.study_xp_intervals
    where user_id = uid
  ) = 2, 'Sequential session was rejected';

  raise notice 'PASS: Sequential sessions allowed';

  assert public.study_timestamp('1700000000000')
    = public.study_timestamp('1700000000'),
    'Timestamp conversion failed';

  raise notice 'PASS: Timestamp normalization';
end;
$$;

select 'ALL XP OVERLAP TESTS PASSED' as result;

rollback;
