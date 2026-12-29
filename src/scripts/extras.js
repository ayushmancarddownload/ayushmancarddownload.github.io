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
  el.style.cssText = 'margin:8px 12px;' + css;
  el.innerHTML = html;
  document.getElementById('gallery').before(el);
  return el;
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
    const input = box('<input type="search" placeholder="🔍 Poster dhundhein: birthday, diwali…" aria-label="Poster search" style="width:100%;padding:10px 14px;border-radius:99px;border:1px solid #f9a8d4;background:#fff;color:#111;font-size:14px">', '').firstChild;
    let timer;
    input.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { query = input.value.trim().toLowerCase(); reload(); }, 400); };
    if (settings.inviteCard) {
      box('<button type="button" onclick="shareReferralOnWhatsApp()" style="width:100%;padding:10px;border-radius:12px;background:#16a34a;color:#fff;font-size:13px;font-weight:700">🎁 Dosto ko bulayein, WhatsApp par share karein</button>', '');
    }
  })());
}
