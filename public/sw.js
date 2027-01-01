// Posty service worker: app offline bhi khulta hai, login / payment kabhi cache nahi hote
const CORE = 'posty-core-v6', MEDIA = 'posty-media-v6', MAX = 160;
const SHELL = ['/', '/offline.html', '/manifest.json', '/app-icon-192.png'];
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
  await Promise.all(keys.filter((k) => k !== CORE && k !== MEDIA && k !== 'posty-user').map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

// Page: hamesha pehle internet (taaki update turant dikhe). Saved copy SIRF tab jab internet na ho.
// Purani saved page pe purana code chalne se login / payment toot-te the, isliye time-out wali stale copy hata di.
async function page(e, url) {
  const c = await caches.open(CORE);
  const key = url.pathname;
  try {
    const res = await fetch(e.request);
    if (res.ok && !key.startsWith('/admin')) c.put(key, res.clone());
    return res;
  } catch {
    return (await c.match(key)) || (await c.match('/offline.html'));
  }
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
  if (u.hostname.endsWith('supabase.co') || u.hostname.includes('razorpay')) return;
  const own = u.origin === self.location.origin;
  // Login (Google) ya payment se wapas aane wale URL SW ko chhoone hi nahi dete
  if (r.mode === 'navigate' && /[?&#](code|error|error_description|access_token|payment_status|payment_id|payment_request_id)=/.test(u.search + u.hash)) return;
  if (r.mode === 'navigate') { if (own) e.respondWith(page(e, u)); return; }
  if ((own && u.pathname.startsWith('/_astro/')) || LIB_HOSTS.includes(u.hostname)) return e.respondWith(cached(e, CORE));
  if (r.destination === 'image' || r.destination === 'font') e.respondWith(cached(e, MEDIA));
});

// ===== Push notification: user ka naam/photo isi device se lagta hai =====
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let d = {};
  try { d = e.data.json(); } catch {}
  let u = {};
  try { u = await (await (await caches.open('posty-user')).match('/__user')).json(); } catch {}
  const put = (t) => String(t || '').replaceAll('{name}', u.name || 'Dost');
  await self.registration.showNotification(put(d.title || 'Posty'), {
    body: put(d.body), icon: u.pic || '/app-icon-192.png', badge: '/app-icon-192.png',
    image: d.image || undefined, data: { url: d.url || '/' },
  });
})()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(e.notification.data?.url || '/'));
});
