// Pro page ke samples: wahi paint() jo asli poster banner banata hai, isliye sample aur app hamesha same dikhte hain
import { paint, LAYOUTS, STYLES, FONTS, STYLE_FONT } from './banner.js';

const $ = (id) => document.getElementById(id);
const svgUrl = (s) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;

// Profile na bana ho to ye pyara demo avatar
const AVATAR = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 100 100"><rect width="100" height="100" fill="#fde2c8"/><path d="M22 58C14 20 40 12 50 13c14-1 36 8 28 47l-6 14H28z" fill="#3b2418"/><path d="M14 102c3-24 20-28 36-28s33 4 36 28z" fill="#e8547a"/><circle cx="50" cy="48" r="23" fill="#f6c29b"/><path d="M27 45c1-20 14-25 25-24 12 0 22 9 21 24-12-2-22-7-27-15-4 8-10 13-19 15z" fill="#3b2418"/><g fill="#3b2418"><circle cx="41" cy="50" r="2.6"/><circle cx="59" cy="50" r="2.6"/></g><g fill="#f08a8a" opacity=".6"><circle cx="35" cy="57" r="4"/><circle cx="65" cy="57" r="4"/></g><path d="M43 60q7 7 14 0" stroke="#8a3b2a" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="50" cy="38" r="2" fill="#d6204e"/></svg>');

// Posters load na hue hon to ye code se bane backgrounds
const art = (a, b, emoji, line) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="300" cy="245" r="165" fill="#fff" opacity=".16"/><text x="300" y="300" font-size="170" text-anchor="middle">${emoji}</text><text x="300" y="460" font-size="56" font-weight="700" font-family="sans-serif" fill="#fff" text-anchor="middle">${line}</text></svg>`);
const ART = [
  art('#ff9a5c', '#b3245a', '🪔', 'Shubh Deepawali'), art('#38bdf8', '#4338ca', '🌅', 'Suprabhat'),
  art('#f472b6', '#7c3aed', '🌸', 'Good Morning'), art('#34d399', '#065f46', '🦚', 'Jai Shri Krishna'),
  art('#fbbf24', '#c2410c', '🌻', 'Shubh Din'), art('#818cf8', '#111827', '🌙', 'Shubh Ratri'),
];

function profile() {
  const u = window.__postyHasProfile?.() ? window.__postyUser?.() : null;
  const sc = u?.socials;
  return {
    name: u?.name || 'Aapka Naam',
    job: u?.extra || 'Aapka Kaam / Business',
    phone: u?.contact || '98XXX XXXXX',
    pic: u?.pic || AVATAR,
    socials: u
      ? (sc?.visible === false ? [] : [['insta', 'IG'], ['fb', 'f']].filter(([k]) => sc?.[k]?.visible && sc[k].val).map(([k, t]) => ({ t, v: sc[k].val })))
      : [{ t: 'IG', v: 'aapka.naam' }, { t: 'f', v: 'Aapka Naam' }],
  };
}

const images = new Map();
function load(src) {
  if (!images.has(src)) {
    images.set(src, new Promise((resolve) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => resolve(i);
      i.onerror = () => resolve(null);
      i.src = src;
    }));
  }
  return images.get(src);
}

let posters = ART;
function pickPosters() {
  const real = (window.__postyPosters?.() || []).map((p) => p.url);
  posters = real.length >= 6 ? [...real].sort(() => Math.random() - 0.5).slice(0, 12) : ART;
}

async function fill(tile, res) {
  const { look, index } = tile._pp;
  const me = profile();
  const img = tile.querySelector('img');
  const canvas = tile.querySelector('canvas');
  let poster = await load(posters[index % posters.length]);
  if (!poster) poster = await load(ART[index % ART.length]);
  const pic = (await load(me.pic)) || (await load(AVATAR));
  img.src = poster.src;
  const style = look.style || 'diwali';
  const fontKey = look.font || STYLE_FONT[style];
  const f = FONTS[fontKey];
  // Sirf zaroori fonts ka wait; net slow ho to bhi sample 2.5 sec me ban jaye
  await Promise.race([
    Promise.all([
      document.fonts.load(`${f.n[1]} 20px "${f.n[0]}"`, 'Aआ'),
      document.fonts.load(`${f.j[1]} 20px "${f.j[0]}"`, 'Aआ'),
      document.fonts.load('400 20px "Font Awesome 6 Brands"', '\uf232'),
    ]).catch(() => {}),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  const cls = look.shape || '';
  paint(canvas, {
    ...me, pic, poster, style, fontKey,
    layout: look.layout || 'curve', color: look.color || 'auto', nf: null, tc: '#fff',
    mirror: false, opacity: 80, size: 80, crop: 60, res, water: Boolean(look.water),
    ringColor: look.ring, ringCls: { contains: (c) => c === cls },
  }, false);
}

function makeTile(look, label, index) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'block w-full text-left rounded-2xl overflow-hidden bg-white border border-amber-100 shadow-md active:scale-95 transition';
  tile.innerHTML = '<span class="block"><img alt="" class="block w-full aspect-square object-cover bg-amber-100"><canvas width="1200" height="400" class="block w-full relative" style="margin-top:-10.83%"></canvas></span><span class="block text-center text-[11px] font-bold text-gray-700 py-1.5"></span>';
  tile.lastElementChild.textContent = label;
  tile._pp = { look, label, index };
  tile.onclick = () => openZoom(tile);
  return tile;
}

async function openZoom(tile) {
  const big = makeTile(tile._pp.look, tile._pp.label, tile._pp.index);
  big.onclick = null;
  $('ppZoomBody').replaceChildren(big);
  $('ppZoom').classList.remove('hidden');
  await fill(big, 1);
}
export function closeProZoom() { $('ppZoom')?.classList.add('hidden'); }

const GROUPS = () => ({
  compare: [[{ water: true }, '🙂 Free (watermark)'], [{}, '👑 Pro (saaf)']],
  layout: Object.entries(LAYOUTS).filter(([k]) => k !== 'old').map(([k, n]) => [{ layout: k }, n]),
  style: Object.entries(STYLES).map(([k, n]) => [{ style: k }, n]),
  font: Object.entries(FONTS).map(([k, v]) => [{ font: k, style: 'plain', layout: 'center' }, v.l]),
  color: [['25,58', 'Brown'], ['222,55', 'Blue'], ['155,55', 'Green'], ['340,55', 'Maroon'], ['268,45', 'Purple'], ['0,0', 'Black']].map(([c, n]) => [{ color: c, style: 'geo' }, n]),
  frame: [
    [{ ring: '#ffc45a' }, 'Gold'], [{ ring: '#6ee7b7' }, 'Mint'], [{ ring: '#fda4af' }, 'Rose'],
    [{ ring: '#ffc45a', shape: 'rounded-2xl' }, 'Square'], [{ layout: 'hexagon' }, 'Hexagon'], [{ layout: 'center' }, 'Beech me photo'],
  ],
});

let observer = null;
let builtFor = '';
export function showProSamples() {
  const page = $('pricingModal');
  if (!page) return;
  setupBuyButtons(page);
  const me = profile();
  const key = JSON.stringify(me) + (window.__postyPosters?.().length ? 'p' : '');
  if (key === builtFor) return;
  builtFor = key;
  pickPosters();
  // Asli posters abhi load ho rahe hon to thodi der me dobara try
  if (posters === ART) setTimeout(() => { if (!page.classList.contains('hidden')) showProSamples(); }, 3000);
  observer?.disconnect();
  // Sample tabhi bante hain jab screen ke paas aayein, taaki page turant khule
  observer = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    observer.unobserve(e.target);
    fill(e.target, 0.4).catch((err) => console.warn('Sample nahi bana:', err));
  }), { root: page, rootMargin: '300px 0px' });
  let i = 0;
  for (const [group, list] of Object.entries(GROUPS())) {
    const box = page.querySelector(`[data-pp="${group}"]`);
    // compare ke dono sample me same poster
    box.replaceChildren(...list.map(([look, label]) => makeTile(look, label, group === 'compare' ? 0 : ++i)));
    [...box.children].forEach((t) => observer.observe(t));
  }
}

let wired = false;
function setupBuyButtons(page) {
  if (wired) return;
  wired = true;
  $('ppZoom').onclick = closeProZoom;
  const main = $('payNowBtn');
  const copies = page.querySelectorAll('[data-pp-buy]');
  const sync = () => copies.forEach((b) => { b.textContent = `⚡ ${$('payBtnText')?.textContent || 'Instant Buy'}`; });
  new MutationObserver(sync).observe(main, { subtree: true, childList: true, characterData: true });
  sync();
  // Neeche wale button upar le jaate hain, taaki plan aur mobile number dikh jaye
  copies.forEach((b) => { b.onclick = () => main.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  new IntersectionObserver(([e]) => $('ppSticky').classList.toggle('hidden', e.isIntersecting || e.boundingClientRect.top > 0), { root: page }).observe(main);
}
