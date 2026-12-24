import { LAYOUTS, STYLES, paint, feedData, drawFeed } from './banner.js';
// ===== Yahan se free/pro badlo =====
export const FREE_LAYOUTS = ['curve', 'center', 'old'];
export const FREE_STYLES = ['plain', 'diwali'];
const MAX_CHANGES = 2;
const isPro = () => !!window.__postyIsPro?.();
const isProDesign = (d) => !!d && (!FREE_LAYOUTS.includes(d.layout) || !FREE_STYLES.includes(d.style));
for (const [obj, free] of [[LAYOUTS, FREE_LAYOUTS], [STYLES, FREE_STYLES]])
  for (const k in obj) if (!free.includes(k)) obj[k] += ' 👑';

function upsell(msg) {
  document.getElementById('upsell')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div id="upsell"><div><p>${msg}</p><button class="buy">👑 Pro Buy Karein</button><button class="no">Baad me</button></div></div>`);
  const box = document.getElementById('upsell');
  box.querySelector('.no').onclick = () => box.remove();
  box.querySelector('.buy').onclick = () => { box.remove(); if (window.openPricingModal) window.openPricingModal(); else location.href = '/?openPricing=true'; };
}

// Share/download par pro design check
window.blockProDesign = (cardId) => {
  if (isPro()) return false;
  const d = cardId ? feedData(document.getElementById(cardId))
    : { layout: localStorage.getItem('bnLayout') || 'curve', style: localStorage.getItem('bnStyle') || 'diwali' };
  if (!isProDesign(d)) return false;
  upsell('Is poster me <b>Pro theme/style</b> use hua hai. Ise use karne ke liye Pro kharidein.');
  return true;
};

// Naam aur photo: free me sirf 2 baar badal sakte hain
const rawSet = Storage.prototype.setItem;
Storage.prototype.setItem = function (k, v) {
  if (this === localStorage && k === 'aestheticUser' && !isPro()) {
    try {
      const old = JSON.parse(this.getItem(k)) || {}, next = JSON.parse(v);
      let blocked = false;
      for (const f of ['name', 'pic']) {
        if (!old[f] || !next[f] || old[f] === next[f]) continue; // pehli baar set karna free
        const used = +this.getItem('postyEdits_' + f) || 0;
        if (used >= MAX_CHANGES) { next[f] = old[f]; blocked = true; } else rawSet.call(this, 'postyEdits_' + f, used + 1);
      }
      if (blocked) { v = JSON.stringify(next); upsell('Free me naam aur photo sirf <b>2 baar</b> badal sakte hain.'); document.querySelector('#upsell .no').onclick = () => location.reload(); }
    } catch (e) {}
  }
  rawSet.call(this, k, v);
};

// ===== Roz dopahar 1:00 se 1:20 (India time) =====
export function offerState(now = Date.now()) {
  const day = 864e5, t = (now + 19800000) % day, start = 13 * 36e5, len = 12e5;
  const active = t >= start && t < start + len;
  return { active, left: active ? start + len - t : (start - t + day) % day };
}
const hms = (ms) => [ms / 36e5, (ms / 6e4) % 60, (ms / 1e3) % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
setInterval(() => {
  const box = document.getElementById('offerBox'); if (!box) return;
  const { active, left } = offerState();
  box.classList.toggle('on', active);
  document.getElementById('offerTime').textContent = (active ? 'Offer khatam hoga: ' : 'Offer shuru hoga: ') + hms(left);
  document.getElementById('offerBtn').disabled = !active;
}, 1000);

// Pro page par theme ke sample
window.renderSamples = () => {
  const box = document.getElementById('themeSamples'); if (!box || box.children.length) return;
  const styles = Object.keys(STYLES), layouts = Object.keys(LAYOUTS).filter((l) => l !== 'old');
  styles.forEach((style, i) => {
    const c = document.createElement('canvas'); box.append(c);
    paint(c, { layout: layouts[i % layouts.length], style, color: 'auto', crop: 60, res: .35, name: 'Aapka Naam', job: STYLES[style].replace(' 👑', ''), phone: '98XXXXXXXX', fontKey: 'poppins', tc: '#fff', opacity: 80, size: 80, socials: [] });
  });
};
