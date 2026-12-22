// Images / fonts / site ki build files phone me save ho jati hain, dobara visit par turant khulti hain.
const CACHE = 'posty-assets-v2', MAX = 160;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
async function trim(c) { const ks = await c.keys(); for (let i = 0; i < ks.length - MAX; i++) await c.delete(ks[i]); }
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname.endsWith('supabase.co') || u.hostname.includes('instamojo')) return; // login / payment kabhi cache nahi
  const media = r.destination === 'image' || r.destination === 'font' || /\.(png|jpe?g|webp|avif|svg|woff2?)$/i.test(u.pathname);
  const built = u.origin === self.location.origin && u.pathname.includes('/_astro/');
  if (!media && !built) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(r);
    const net = fetch(r).then((res) => { if (res && (res.ok || res.type === 'opaque')) { c.put(r, res.clone()).then(() => trim(c)); } return res; }).catch(() => hit);
    return hit || net; // cache me ho to turant, saath me background me taza copy
  }));
});
