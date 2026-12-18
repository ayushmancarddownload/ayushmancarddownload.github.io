# Posty — postbnao.com

Astro static site. Deploy: GitHub Pages (root repo `<username>.github.io`) + custom domain `postbnao.com`.

- Local: `npm install && npm run dev`  |  Build: `npm run build` → `dist/`
- Posters: `public/posters/<category-name>/` me images daalein (folder ka naam hi category banta hai)
- Fonts: `public/fonts/` me .ttf/.woff2 daalein
- Supabase: `supabase/setup.sql` ek baar SQL Editor me run karein
- Supabase URL/key 3 jagah hai (same): `src/scripts/app.js`, `src/pages/profile.astro`, `src/pages/admin.astro`
