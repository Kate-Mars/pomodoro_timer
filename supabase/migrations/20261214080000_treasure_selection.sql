begin;

alter table public.treasure_wallets
add column selected_island text
check (selected_island in ('crystal', 'moon', 'golden'));

create function public.select_treasure_island(p_island text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  if p_island is not null and not exists (
    select 1
    from public.treasure_purchases
    where user_id = uid
      and island_id = p_island
  ) then
    return false;
  end if;

  insert into public.treasure_wallets(user_id, coins)
  values (uid, 0)
  on conflict (user_id) do nothing;

  update public.treasure_wallets
  set selected_island = p_island
  where user_id = uid;

  return true;
end;
$$;

revoke all on function public.select_treasure_island(text)
from public, anon, authenticated;

grant execute on function public.select_treasure_island(text)
to authenticated;

notify pgrst, 'reload schema';

commit;
