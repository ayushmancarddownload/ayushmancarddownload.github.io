const V = 'posty-v3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return; // Supabase / Google / CDN ko haath nahi lagate
  if (r.mode === 'navigate') {
    // Network-first (nayi site turant), offline par cache
    const key = u.origin + u.pathname;
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(V).then((ca) => ca.put(key, c)); } return res; })
      .catch(() => caches.match(key).then((m) => m || caches.match(u.origin + '/'))));
    return;
  }
  if (/^\/(_astro|posters|fonts)\//.test(u.pathname) || /\.(webp|png|jpe?g|svg|woff2?)$/.test(u.pathname)) {
    // Cache-first (images/fonts/js bahut tez)
    e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(V).then((ca) => ca.put(r, c)); } return res; })));
  }
});
