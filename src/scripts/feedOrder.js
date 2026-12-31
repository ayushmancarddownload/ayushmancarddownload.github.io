// Feed ka order: dekhi hui image/video 60 din tak feed me nahi, aur All me categories mix.
const KEY = 'postySeenAt';
const KEEP_DAYS = 60; // 2 mahine
const MIN = 6;        // har category me kam se kam itne, chahe dekhe hue hon

// Photo ki pehchaan: Instagram/Facebook link ka ?... har baar badalta hai, file ka naam nahi
function idOf(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'images.weserv.nl') return idOf(u.searchParams.get('url'));
    if (/(fbcdn\.net|cdninstagram\.com)$/.test(u.hostname)) return 'fb:' + u.pathname.split('/').pop();
    return u.href;
  } catch { return url; }
}
const today = () => Math.floor(Date.now() / 86400000);

function read() {
  try {
    const map = JSON.parse(localStorage.getItem(KEY)) || {};
    const out = {};
    for (const [url, day] of Object.entries(map)) if (today() - day < KEEP_DAYS) out[idOf(url)] = day;
    return out;
  } catch { return {}; }
}

export function markSeen(url) {
  const map = read();
  map[idOf(url)] = today();
  try { localStorage.setItem(KEY, JSON.stringify(map)); } catch {}
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---- Pasand: har category ke points, dheere-dheere ghat-te hain ----
const TASTE = 'postyTaste';
function taste() {
  try {
    const t = JSON.parse(localStorage.getItem(TASTE)) || { day: today(), s: {} };
    const gap = today() - t.day;
    if (gap > 0) { for (const c in t.s) t.s[c] *= 0.9 ** gap; t.day = today(); }
    return t;
  } catch { return { day: today(), s: {} }; }
}
export function like(category, points) {
  if (!category) return;
  const t = taste();
  t.s[category] = Math.min(60, (t.s[category] || 0) + points);
  try { localStorage.setItem(TASTE, JSON.stringify(t)); } catch {}
}

// Baad me jode gaye links: jab tak user dekh na le, apni category me sabse upar
function newOnes(list) {
  try {
    const known = JSON.parse(localStorage.getItem('postyKnown2'));
    const map = known || {};
    for (const p of list) if (!(idOf(p.url) in map)) map[idOf(p.url)] = known ? Date.now() : 0;
    localStorage.setItem('postyKnown2', JSON.stringify(map));
    return new Map(list.map((p) => [p.url, map[idOf(p.url)]]));
  } catch { return new Map(); }
}

// Har round me har category se ek. Pasand wali category round me pehle aati hai.
function mix(groups) {
  const score = taste().s;
  const names = shuffle(Object.keys(groups)).sort((a, b) => (score[b] || 0) - (score[a] || 0));
  const out = [];
  const max = Math.max(0, ...names.map((c) => groups[c].length));
  for (let i = 0; i < max; i++) for (const c of names) if (groups[c][i]) out.push(groups[c][i]);
  return out;
}

export function orderFeed(list, showAll = false) {
  const map = read();
  const unique = [...new Map(list.map((p) => [idOf(p.url), p])).values()];
  const added = newOnes(unique);
  const place = new Map(unique.map((p, i) => [p.url, i])); // list me niche = naya
  const groups = {}, seen = {};
  for (const p of shuffle(unique)) {
    groups[p.category] ||= [];
    if (idOf(p.url) in map) (seen[p.category] ||= []).push(p);
    else groups[p.category].push(p);
  }
  // category ke andar: pehle naye upload, baaki random; kam pade to sabse purane dekhe hue
  for (const [c, g] of Object.entries(groups)) {
    g.sort((a, b) => (added.get(b.url) || 0) - (added.get(a.url) || 0)
      || (added.get(a.url) ? place.get(b.url) - place.get(a.url) : 0));
    const old = (seen[c] || []).sort((a, b) => map[idOf(a.url)] - map[idOf(b.url)]);
    g.push(...(showAll ? old : old.slice(0, Math.max(0, MIN - g.length))));
  }
  return mix(groups);
}

// ---- User kya karta hai ----
const ACTIONS = [['downloadFeedItem', 5], ['shareFeedItem', 5], ['toggleFavorite', 4], ['openEditor', 3]];
globalThis.document?.addEventListener('click', (e) => {
  const item = e.target.closest?.('.gallery-item');
  const code = e.target.closest?.('[onclick]')?.getAttribute('onclick') || '';
  const hit = ACTIONS.find(([name]) => code.includes(name));
  if (item && hit) like(item.dataset.cat, hit[1]);
}, true);

const timers = new WeakMap();
export function watchDwell(el) {
  if (!globalThis.IntersectionObserver) return;
  new IntersectionObserver(([e], obs) => {
    clearTimeout(timers.get(el));
    if (e.isIntersecting) timers.set(el, setTimeout(() => {
      if (document.hidden) return;
      like(el.dataset.cat, 1); obs.disconnect();
    }, 3000));
  }, { threshold: 0.6 }).observe(el);
}
