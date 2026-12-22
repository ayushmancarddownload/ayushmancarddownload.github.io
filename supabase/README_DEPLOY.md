# Posty: deploy kaise karein

## Sirf site (UI, banner, design, feed) badli ho
-> Bas site ka zip deploy karein (GitHub Pages / GitLab Pages). Supabase me kuch nahi karna.
-> Users ko delete NAHI karna, logout karwane ki zarurat nahi.

## Kab Supabase me kuch karna hai
- Sirf tab jab `supabase/*.sql` ya Edge Function (create-instamojo-payment) badli ho.
- SQL: Supabase -> SQL Editor me chalayein. Naya column hamesha DEFAULT ke saath jodein.
- Function: `supabase functions deploy create-instamojo-payment`

## Rules (taaki purane users na tootein)
1. Login / Pro status / payment ka code sirf `src/lib/backend.js` me hai. UI se seedha `sb.auth` ya `functions.invoke` na likhein.
2. Table / Function ke naam aur jo data wo wapas deti hain, wo na badlein. Naya chahiye to naya field jodein.
3. `Layout.astro` me supabase-js ka version fixed hai (2.120.0). Jab update karna ho to naya version test karke hi badlein.
4. Authentication -> URL Configuration me Site URL aur Redirect URLs me apna domain hona chahiye.

## Update ke baad login / payment toote to
1. Login fail par ab site khud error dikhati hai (jaise "Database error granting user"). Wo line note karein.
2. `supabase/CHECK_DB.sql` ke 4 queries chalakar result dekhein.
3. Supabase -> Edge Functions -> create-instamojo-payment -> Logs, aur Authentication -> Logs dekhein.
4. User ko kabhi delete na karein.
