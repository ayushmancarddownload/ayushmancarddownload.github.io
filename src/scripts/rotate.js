// Ek poster 2 baar dikhta hai, fir 3 mahine baad, uske baad har 6 mahine me ek baar.
// Record isi phone/browser (localStorage) me rehta hai.
const KEY = 'postySeen';
const DAY = 864e5;
const VISIT = 6 * 36e5; // 6 ghante ke andar dobara dekhna = wahi ek baar
const MIN = 6;          // feed kabhi khali na ho

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };

export function canShow(rec, now = Date.now()) {
  if (!rec) return true;
  const [count, last] = rec;
  if (count < 2 || now - last < VISIT) return true;
  return now - last >= (count === 2 ? 90 : 180) * DAY;
}

// Har refresh par poori list random: kisi bhi number wali photo sabse upar aa sakti hai.
// Pehle kabhi na dikhi photos aage, aur abhi-abhi dikhi 4 photos sabse peeche.
let start = read();
const at = (url) => start[url]?.[2] || start[url]?.[1] || 0;
const lastFour = () => new Set(Object.keys(start).sort((a, b) => at(b) - at(a)).slice(0, 4));
const keys = new Map(); // ek page par order wahi rahe
let recent = lastFour();
// Refresh button: naya random order
export function reshuffle() { start = read(); recent = lastFour(); keys.clear(); }
const key = (url) => {
  if (!keys.has(url)) keys.set(url, (recent.has(url) ? 2 : at(url) ? 1 : 0) + Math.random());
  return keys.get(url);
};
const order = (a, b) => key(a.url) - key(b.url);

export function rotate(list) {
  const seen = read();
  const fresh = list.filter((p) => canShow(seen[p.url])).sort(order);
  if (fresh.length >= MIN) return fresh;
  // naye kam pad gaye: sabse purane dekhe hue wapas jodo
  const rest = list.filter((p) => !canShow(seen[p.url])).sort(order);
  return fresh.concat(rest.slice(0, MIN - fresh.length));
}

function markSeen(url) {
  const seen = read(), now = Date.now(), [count, last] = seen[url] || [0, 0];
  // [kitni baari, pichhli baari ka time, aakhri baar kab dikha]
  seen[url] = now - last < VISIT ? [count, last, now] : [count + 1, now, now];
  try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) {}
}

// Sirf wahi poster gino jo screen par kam se kam 1 second dikha aur load hua
if ('IntersectionObserver' in window) {
  const timers = new Map();
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    const card = e.target;
    clearTimeout(timers.get(card));
    if (e.isIntersecting) timers.set(card, setTimeout(() => {
      if (card.querySelector('img.main-img')?.naturalWidth || card.querySelector('video')?.videoWidth) markSeen(card.dataset.url);
    }, 1000));
  }), { threshold: 0.5 });
  const watch = () => document.querySelectorAll('.poster-capture-area[data-url]:not([data-seen-watch])')
    .forEach((c) => { c.dataset.seenWatch = '1'; io.observe(c); });
  new MutationObserver(watch).observe(document.body, { childList: true, subtree: true });
  watch();
}
