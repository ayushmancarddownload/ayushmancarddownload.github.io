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

// Har category se baari-baari ek
function mix(list) {
  const groups = {};
  for (const p of list) (groups[p.category] ||= []).push(p);
  const queues = shuffle(Object.values(groups));
  const out = [];
  for (let i = 0; out.length < list.length; i++) for (const q of queues) if (q[i]) out.push(q[i]);
  return out;
}

export function orderFeed(list) {
  const map = read();
  const unique = [...new Map(list.map((p) => [p.url, p])).values()];
  const fresh = shuffle(unique.filter((p) => !(p.url in map)));
  // sab dekh liye hon to sabse purani dekhi hui pehle
  const old = shuffle(unique.filter((p) => p.url in map)).sort((a, b) => map[a.url] - map[b.url]);
  return [...mix(fresh), ...old];
}
