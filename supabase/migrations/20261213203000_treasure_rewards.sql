begin;

create table public.treasure_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coins integer not null default 0 check (coins >= 0)
);

create table public.treasure_chests (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  reward integer not null check (reward > 0),
  opened boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, session_id)
);

create table public.treasure_purchases (
  user_id uuid not null references auth.users(id) on delete cascade,
  island_id text not null
    check (island_id in ('crystal', 'moon', 'golden')),
  purchased_at timestamptz not null default now(),
  primary key (user_id, island_id)
);

alter table public.treasure_wallets enable row level security;
alter table public.treasure_chests enable row level security;
alter table public.treasure_purchases enable row level security;

create policy wallet_read on public.treasure_wallets
  for select to authenticated
  using (auth.uid() = user_id);

create policy chest_read on public.treasure_chests
  for select to authenticated
  using (auth.uid() = user_id);

create policy purchase_read on public.treasure_purchases
  for select to authenticated
  using (auth.uid() = user_id);

revoke all on public.treasure_wallets,
  public.treasure_chests,
  public.treasure_purchases
  from public, anon, authenticated;

grant select on public.treasure_wallets,
  public.treasure_chests,
  public.treasure_purchases
  to authenticated;

create function public.reward_completed_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'completed' then
    insert into public.treasure_chests
      (user_id, session_id, reward)
    values (
      new.user_id,
      new.id,
      case
        when new.duration_minutes >= 50 then 200
        when new.duration_minutes >= 25 then 100
        when new.duration_minutes >= 15 then 60
        else 30
      end
    )
    on conflict (user_id, session_id) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.reward_completed_session()
  from public, anon, authenticated;

create trigger treasure_session_reward
after insert on public.pomodoro_sessions
for each row
execute function public.reward_completed_session();

create function public.open_treasure_chest(p_session uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  amount integer;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  update public.treasure_chests
  set opened = true
  where user_id = uid
    and session_id = p_session
    and opened = false
  returning reward into amount;

  if amount is null then
    return 0;
  end if;

  insert into public.treasure_wallets(user_id, coins)
  values (uid, amount)
  on conflict (user_id)
  do update set coins =
    public.treasure_wallets.coins + excluded.coins;

  return amount;
end;
$$;

create function public.buy_treasure_island(p_island text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  price integer;
  balance integer;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  price := case p_island
    when 'crystal' then 30
    when 'moon' then 100
    when 'golden' then 200
    else null
  end;

  if price is null then
    raise exception 'Unknown island';
  end if;

  insert into public.treasure_wallets(user_id, coins)
  values (uid, 0)
  on conflict (user_id) do nothing;

  select coins into balance
  from public.treasure_wallets
  where user_id = uid
  for update;

  if exists (
    select 1 from public.treasure_purchases
    where user_id = uid and island_id = p_island
  ) then
    return true;
  end if;

  if balance < price then
    return false;
  end if;

  update public.treasure_wallets
  set coins = coins - price
  where user_id = uid;

  insert into public.treasure_purchases(user_id, island_id)
  values (uid, p_island);

  return true;
end;
$$;

revoke all on function public.open_treasure_chest(uuid)
  from public, anon, authenticated;

revoke all on function public.buy_treasure_island(text)
  from public, anon, authenticated;

grant execute on function public.open_treasure_chest(uuid)
  to authenticated;

grant execute on function public.buy_treasure_island(text)
  to authenticated;

notify pgrst, 'reload schema';

commit;
