// Posty service worker: app offline bhi khulta hai, login / payment kabhi cache nahi hote
const CORE = 'posty-core-v3', MEDIA = 'posty-media-v3', MAX = 160;
const SHELL = ['/', '/offline.html', '/manifest.json', '/icons/icon-192.png'];
const LIB_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CORE);
  await c.addAll(SHELL);
  // home page ki CSS/JS bhi pehli visit me hi save
  const html = await (await c.match('/')).text();
  const files = [...new Set(html.match(/\/_astro\/[^"' )]+/g) || [])];
  await Promise.all(files.map((f) => c.add(f).catch(() => {})));
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k !== CORE && k !== MEDIA).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

// Page: pehle internet (taaki update turant dikhe), slow / band ho to saved copy
async function page(e, url) {
  const c = await caches.open(CORE);
  const key = url.pathname; // ?payment_status wagaira cache key me nahi
  const net = fetch(e.request).then(async (res) => {
    if (res.ok && !key.startsWith('/admin')) await c.put(key, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  const saved = await c.match(key);
  const slow = new Promise((ok) => setTimeout(() => ok(saved), 4000));
  try { return await (saved ? Promise.race([net, slow]) : net); }
  catch { return saved || c.match('/offline.html'); }
}

async function cached(e, name) {
  const c = await caches.open(name);
  const hit = await c.match(e.request);
  const net = fetch(e.request).then(async (res) => {
    if (res.ok || res.type === 'opaque') {
      await c.put(e.request, res.clone());
      if (name === MEDIA) {
        const ks = await c.keys();
        for (let i = 0; i < ks.length - MAX; i++) await c.delete(ks[i]);
      }
    }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  return hit || net;
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname.endsWith('supabase.co') || u.hostname.includes('instamojo')) return;
  const own = u.origin === self.location.origin;
  if (r.mode === 'navigate') { if (own) e.respondWith(page(e, u)); return; }
  if ((own && u.pathname.startsWith('/_astro/')) || LIB_HOSTS.includes(u.hostname)) return e.respondWith(cached(e, CORE));
  if (r.destination === 'image' || r.destination === 'font') e.respondWith(cached(e, MEDIA));
});
