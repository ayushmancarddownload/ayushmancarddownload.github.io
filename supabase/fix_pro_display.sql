-- PRO DISPLAY FIX (ek baar Supabase SQL Editor me RUN karein, dobara run karna safe hai)
-- Admin panel se Pro activate hone ke baad user ko apni subscription padhne ki permission pakki karta hai.

create table if not exists public.subscriptions (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  plan       text not null default 'free',
  pro_until  bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
drop policy if exists "read own subscription" on public.subscriptions;
create policy "read own subscription" on public.subscriptions
  for select to authenticated using (auth.uid() = user_id);
grant select on public.subscriptions to authenticated;

-- admin_set_pro me updated_at bhi set ho
-- (purana function alag return type ka ho sakta hai, isliye pehle drop)
drop function if exists public.admin_set_pro(uuid, integer, text);

create or replace function public.admin_set_pro(target_user uuid, days int, plan_name text)
returns json
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  cur bigint;
  new_until bigint;
  new_plan text;
begin
  if not public.is_admin() then
    raise exception 'Admin access nahi hai';
  end if;
  if not exists (select 1 from auth.users where id = target_user) then
    raise exception 'User nahi mila';
  end if;

  select coalesce(pro_until::bigint, 0) into cur
  from public.subscriptions where user_id = target_user limit 1;

  if days > 0 then
    new_until := greatest(now_ms, coalesce(cur, 0)) + days::bigint * 86400000;
    new_plan := plan_name;
  else
    new_until := 0;
    new_plan := 'free';
  end if;

  insert into public.subscriptions (user_id, plan, pro_until, updated_at)
  values (target_user, new_plan, new_until, now())
  on conflict (user_id) do update
    set plan = excluded.plan, pro_until = excluded.pro_until, updated_at = now();

  return json_build_object('success', true, 'proUntil', new_until);
end;
$$;
revoke all on function public.admin_set_pro(uuid, int, text) from public, anon;
grant execute on function public.admin_set_pro(uuid, int, text) to authenticated;
