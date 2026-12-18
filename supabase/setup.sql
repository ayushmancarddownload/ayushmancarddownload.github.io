-- POSTY: COMPLETE SUPABASE SETUP (postbnao.com)
-- Supabase Dashboard > SQL Editor > New query > poora paste karke RUN. Dobara run karna safe hai.

-- 1) Pro subscriptions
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

-- 2) Referrals
create table if not exists public.referrals (
  id           bigint generated always as identity primary key,
  referrer_id  uuid not null references auth.users(id) on delete cascade,
  referred_id  uuid not null unique references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now()
);
alter table public.referrals enable row level security;
drop policy if exists "read own referrals" on public.referrals;
create policy "read own referrals" on public.referrals
  for select to authenticated using (auth.uid() = referrer_id);

-- Referral claim: 2 dost = 7 din, 5 dost = 30 din, 10 dost = 90 din Pro
create or replace function public.claim_referral(referrer_uuid uuid)
returns json
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  me uuid := auth.uid();
  total int;
  bonus int := 0;
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  cur bigint;
begin
  if me is null then raise exception 'Login required'; end if;
  if referrer_uuid = me then raise exception 'Self referral'; end if;
  if not exists (select 1 from auth.users where id = referrer_uuid) then raise exception 'Referrer not found'; end if;
  if exists (select 1 from public.referrals where referred_id = me) then
    return json_build_object('success', false, 'error', 'Already referred');
  end if;

  insert into public.referrals (referrer_id, referred_id) values (referrer_uuid, me);
  select count(*) into total from public.referrals where referrer_id = referrer_uuid;

  if total = 2 then bonus := 7;
  elsif total = 5 then bonus := 30;
  elsif total = 10 then bonus := 90;
  end if;

  if bonus > 0 then
    select coalesce(pro_until, 0) into cur from public.subscriptions where user_id = referrer_uuid;
    insert into public.subscriptions (user_id, plan, pro_until)
      values (referrer_uuid, 'referral', greatest(now_ms, coalesce(cur, 0)) + bonus::bigint * 86400000)
    on conflict (user_id) do update
      set pro_until = greatest(now_ms, coalesce(public.subscriptions.pro_until, 0)) + bonus::bigint * 86400000,
          plan = 'referral', updated_at = now();
  end if;

  return json_build_object('success', true, 'total', total, 'bonus_days', bonus);
end;
$$;
revoke all on function public.claim_referral(uuid) from public, anon;
grant execute on function public.claim_referral(uuid) to authenticated;

-- 3) Account delete (profile page ka "Permanent Account Delete")
create or replace function public.delete_user_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_user_account() from public, anon;
grant execute on function public.delete_user_account() to authenticated;

-- 4) ADMIN PANEL
-- Admin banane ke liye: Table Editor > admins > Insert row > Google email.
create table if not exists public.admins (
  email      text primary key,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- (koi policy nahi = site se koi is table ko padh/badal nahi sakta, sirf aap dashboard se)

insert into public.admins (email) values
  ('nirajsidar97@gmail.com')
on conflict (email) do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
       or (coalesce(auth.jwt() ->> 'phone', '') <> '' and email = (auth.jwt() ->> 'phone'))
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create or replace function public.admin_get_users()
returns json
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  result json;
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if not public.is_admin() then
    raise exception 'Admin access nahi hai';
  end if;

  select json_build_object(
    'users', coalesce(json_agg(u order by u."isPro" desc, u.created_at desc), '[]'::json),
    'stats', json_build_object(
      'totalUsers', count(*),
      'activePro', count(*) filter (where u."isPro")
    )
  )
  into result
  from (
    select
      au.id,
      coalesce(au.email, au.phone) as email,
      au.created_at,
      coalesce(au.raw_user_meta_data ->> 'custom_name', au.raw_user_meta_data ->> 'full_name',
               au.raw_user_meta_data ->> 'name', split_part(coalesce(au.email, au.phone), '@', 1)) as name,
      coalesce(au.raw_user_meta_data ->> 'custom_pic', au.raw_user_meta_data ->> 'avatar_url',
               au.raw_user_meta_data ->> 'picture', '') as avatar,
      coalesce(s.plan, 'free') as plan,
      coalesce(s.pro_until::bigint, 0) > now_ms as "isPro",
      greatest(0, ceil((coalesce(s.pro_until::bigint, 0) - now_ms) / 86400000.0))::int as "daysLeft"
    from auth.users au
    left join public.subscriptions s on s.user_id = au.id
  ) u;

  return result;
end;
$$;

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
    set plan = excluded.plan,
        pro_until = excluded.pro_until,
        updated_at = now();

  return json_build_object('success', true, 'proUntil', new_until, 'plan', new_plan);
end;
$$;

revoke all on function public.admin_get_users() from public, anon;
revoke all on function public.admin_set_pro(uuid, int, text) from public, anon;
grant execute on function public.admin_get_users() to authenticated;
grant execute on function public.admin_set_pro(uuid, int, text) to authenticated;
