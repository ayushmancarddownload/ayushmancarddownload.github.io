# Posty — postbnao.com

Astro + Tailwind (build-time) static site. Deploy: GitHub Pages (root repo) + custom domain `postbnao.com`.

- Local: `npm install && npm run dev`  |  Build: `npm run build` → `dist/`
- Posters: `public/posters/<category>/` (WebP/JPG/PNG; WebP, max ~1000px width best). Folder name = category.
- Fonts: `public/fonts/` me .ttf/.woff2 daalein
- Supabase: `supabase/setup.sql` ek baar SQL Editor me run karein
- Login: sirf Google. `src/layouts/Layout.astro` me `POSTY_GOOGLE_CLIENT_ID` bharein (khali ho to purana redirect login chalega)
- Supabase URL/key 3 jagah (same): `src/scripts/app.js`, `src/pages/profile.astro`, `src/pages/admin.astro`
