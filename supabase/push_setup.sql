create table if not exists public.push_subs (
  endpoint text primary key,
  sub jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security; -- site se seedha padh nahi sakte

create or replace function public.save_push(sub jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(sub->>'endpoint','') !~ '^https://' or length(sub::text) > 2000 then
    raise exception 'invalid subscription';
  end if;
  insert into push_subs (endpoint, sub) values (save_push.sub->>'endpoint', save_push.sub)
  on conflict (endpoint) do update set sub = excluded.sub;
end $$;
grant execute on function public.save_push(jsonb) to anon, authenticated;
