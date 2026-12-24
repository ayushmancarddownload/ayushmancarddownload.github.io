-- Har NAYE user ko 30 din Pro free. Supabase -> SQL Editor me ek baar chalayein.
create or replace function public.give_free_trial() returns trigger language plpgsql as $$
begin
  new.plan_expiry := greatest(new.plan_expiry, now() + interval '30 days');
  return new;
end $$;

drop trigger if exists free_trial_on_signup on public.profiles;
create trigger free_trial_on_signup before insert on public.profiles
for each row execute function public.give_free_trial();
