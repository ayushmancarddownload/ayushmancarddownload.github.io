-- FEEDBACK / CONTACT table (Supabase > SQL Editor me ek baar RUN karein)
create table if not exists public.feedback (
  id         bigserial primary key,
  type       text not null check (type in ('feedback','contact')),
  name       text,
  email      text,
  message    text not null check (char_length(message) between 5 and 2000),
  rating     int  check (rating between 1 and 5),
  page       text,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;

drop policy if exists "anyone can send feedback" on public.feedback;
create policy "anyone can send feedback" on public.feedback
  for insert to anon, authenticated with check (true);

-- Sirf admin padh sakta hai (Table Editor me aap owner ho, wahan se bhi dikhega)
drop policy if exists "admin reads feedback" on public.feedback;
create policy "admin reads feedback" on public.feedback
  for select to authenticated using (public.is_admin());
