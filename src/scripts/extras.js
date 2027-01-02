// Sab kuch public/settings.json se chalta hai: code chhune ki zarurat nahi.
export let settings = {};
let query = '';
const words = (p) => decodeURIComponent(`${p.category} ${p.url.split('/').pop()}`).toLowerCase();

export function searchFilter(list) {
  return query ? list.filter((p) => words(p).includes(query)) : list;
}

// Tyohar wale posters sabse upar, phir categoryOrder
export function promote(list) {
  const today = new Date().setHours(0, 0, 0, 0);
  const tags = (settings.festivals || []).filter((f) => {
    const days = (new Date(f.date + 'T00:00:00') - today) / 86400000;
    return days >= 0 && days <= (settings.festivalDaysBefore ?? 3);
  }).flatMap((f) => f.tags);
  const order = settings.categoryOrder || [];
  const rank = (p) => {
    if (tags.some((t) => words(p).includes(t))) return -1;
    const i = order.indexOf(p.category);
    return i < 0 ? order.length : i;
  };
  return [...list].sort((a, b) => rank(a) - rank(b));
}

function box(html, css) {
  const el = document.createElement('div');
  el.style.cssText = 'margin:8px auto;width:calc(100% - 24px);max-width:640px;' + css;
  el.innerHTML = html;
  document.getElementById('gallery').before(el);
  return el;
}

function streakStrip() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem('postyStreak')) || {}; } catch {}
  const done = new Set(d.history || []);
  const n = d.currentStreak || 1;
  const p = (v) => String(v).padStart(2, '0');
  const week = [6, 5, 4, 3, 2, 1, 0].map((ago) => {
    const t = new Date(); t.setDate(t.getDate() - ago);
    const on = ago === 0 || done.has(`${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`);
    return `<span style="display:flex;flex-direction:column;align-items:center;gap:2px;font-size:9px">${['र','सो','मं','बु','गु','शु','श'][t.getDay()]}<b style="width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:${on ? '#fff' : 'rgba(255,255,255,.25)'};color:#ea580c">${on ? '✓' : ''}</b></span>`;
  }).join('');
  const goal = [3, 7, 15, 30, 90, 180, 365].find((g) => g > n) || 365;
  box(`<a href="${import.meta.env.BASE_URL.replace(/\/?$/, '/')}streak/" style="display:block;color:#fff">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
      <div><div style="font-size:18px;font-weight:800">🔥 ${n} दिन की स्ट्रीक</div><div style="font-size:11px">कल ज़रूर आएँ, वरना टूट जाएगी!</div></div>
      <span style="font-size:11px;font-weight:700;white-space:nowrap">🎯 ${goal - n} दिन बाकी ›</span></div>
    <div style="display:flex;justify-content:space-between;margin-top:8px">${week}</div></a>`,
    'padding:12px;border-radius:16px;background:linear-gradient(135deg,#f59e0b,#f43f5e)');
}

function analytics(id) {
  if (!id) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id);
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
  document.head.appendChild(s);
  const report = (msg) => window.gtag('event', 'exception', { description: String(msg).slice(0, 150) });
  window.addEventListener('error', (e) => report(e.message));
  window.addEventListener('unhandledrejection', (e) => report(e.reason?.message || e.reason));
}

let ready;
export function loadSettings(reload) {
  return ready || (ready = (async () => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL.replace(/\/?$/, '/')}settings.json?t=${Date.now()}`, { cache: 'no-store' });
      settings = await res.json();
    } catch { settings = {}; }
    if (!document.getElementById('gallery')) return;
    analytics(settings.gaId);
    const n = settings.notice;
    if (n?.show && n.text) {
      const el = box('', 'padding:10px 12px;border-radius:12px;background:#fde68a;color:#422006;font-size:13px;font-weight:700;text-align:center;');
      el.textContent = n.text;
      if (/^https:\/\//.test(n.link)) el.onclick = () => window.open(n.link, '_blank', 'noopener');
    }
    streakStrip();
  })());
}
