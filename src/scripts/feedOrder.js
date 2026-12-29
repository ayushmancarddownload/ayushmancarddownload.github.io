// Feed ka order: dekhi hui image 90 din tak peeche, aur All me categories mix.
const KEY = 'postySeenAt';
const KEEP_DAYS = 90; // 3 mahine
const today = () => Math.floor(Date.now() / 86400000);

function read() {
  try {
    const map = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const url in map) if (today() - map[url] >= KEEP_DAYS) delete map[url];
    return map;
  } catch { return {}; }
}

export function markSeen(url) {
  const map = read();
  map[url] = today();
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

// Naye upload hue posters ko 3 din tak apni category me upar rakhein
function newOnes(list) {
  try {
    const known = JSON.parse(localStorage.getItem('postyKnown'));
    const map = known || {};
    for (const p of list) if (!(p.url in map)) map[p.url] = known ? today() : 0;
    localStorage.setItem('postyKnown', JSON.stringify(map));
    return new Set(list.filter((p) => today() - map[p.url] < 3).map((p) => p.url));
  } catch { return new Set(); }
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

export function orderFeed(list) {
  const map = read();
  const unique = [...new Map(list.map((p) => [p.url, p])).values()];
  const isNew = newOnes(unique);
  const groups = {};
  for (const p of shuffle(unique)) (groups[p.category] ||= []).push(p);
  // category ke andar: naye, phir bina dekhe, phir sabse purane dekhe hue
  const rank = (p) => (p.url in map ? map[p.url] : isNew.has(p.url) ? -1 : 0);
  for (const g of Object.values(groups)) g.sort((a, b) => rank(a) - rank(b));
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
