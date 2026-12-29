-- Supabase -> SQL Editor me ek ek query chalakar result bhejein (kuch badalta nahi, sirf dekhta hai).

-- 1) auth.users par kaun se triggers hain (inme se koi fail ho to purane users ka login toot-ta hai)
select tgname as trigger_name, pg_get_triggerdef(t.oid) as definition
from pg_trigger t where tgrelid = 'auth.users'::regclass and not tgisinternal;

-- 2) Pro status kis table me hai (profiles ya subscriptions) aur unke columns
select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name in ('profiles', 'subscriptions', 'referrals')
order by table_name, ordinal_position;

-- 3) In tables par RLS policies
select tablename, policyname, cmd, qual
from pg_policies where schemaname = 'public' and tablename in ('profiles', 'subscriptions', 'referrals');

-- 4) Kisi ek purane user ka data (email badal kar chalayein)
select au.id, au.email, au.last_sign_in_at,
       (select count(*) from public.profiles p where p.id = au.id) as profile_rows,
       (select count(*) from public.subscriptions s where s.user_id = au.id) as subscription_rows
from auth.users au where au.email = 'USER_KA_EMAIL@gmail.com';
