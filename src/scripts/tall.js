// Bahut lambi (tall) images: pehle crop hoti thi. Ab poori image chhoti hokar dikhti hai
// aur aas-paas image ke rang ka pattern lagta hai. Normal / chhoti images ko ye kuch nahi karta.
const TALL_LIMIT = 1.12; // image ka 12% se zyada crop hota ho tabhi "lambi" maanenge

function avgColor(img) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 12;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 12, 12);
    const d = x.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; r /= n * 255; g /= n * 255; b /= n * 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), df = max - min;
    const h = !df ? 25 : (max === r ? ((g - b) / df) % 6 : max === g ? (b - r) / df + 2 : (r - g) / df + 4) * 60;
    return { h: Math.round((h + 360) % 360), s: Math.round(Math.min(65, Math.max(18, df * 110))) };
  } catch { return { h: 25, s: 45 }; }
}

function pattern(h, s) {
  const C = `hsla(${h},${Math.min(80, s + 15)}%,72%,.30)`;
  const k = Math.round(h / 20) % 3;
  const svg = k === 0
    ? `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><circle cx='7' cy='7' r='2.3' fill='${C}'/><circle cx='21' cy='21' r='2.3' fill='${C}'/></svg>`
    : k === 1
      ? `<svg xmlns='http://www.w3.org/2000/svg' width='38' height='38'><path d='M19 4 L34 19 L19 34 L4 19 Z' fill='none' stroke='${C}' stroke-width='1.6'/></svg>`
      : `<svg xmlns='http://www.w3.org/2000/svg' width='34' height='34'><path d='M17 9v16M9 17h16' stroke='${C}' stroke-width='2.2' stroke-linecap='round'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function fitTall(img) {
  const wrap = img.parentElement;
  if (!wrap || !img.naturalWidth) return;
  wrap.classList.remove('tall-fit'); img.style.height = ''; wrap.style.cssText = wrap.style.cssText.replace(/background[^;]*;?/g, '');
  const cw = wrap.clientWidth;
  const maxH = parseFloat(getComputedStyle(img).maxHeight);
  if (!cw || !Number.isFinite(maxH)) return;
  const fullH = cw * img.naturalHeight / img.naturalWidth;
  if (fullH <= maxH * TALL_LIMIT) return; // normal image: jaisi thi waisi
  const { h, s } = avgColor(img);
  wrap.classList.add('tall-fit');
  wrap.style.backgroundColor = `hsl(${h},${s}%,22%)`;
  wrap.style.backgroundImage = `radial-gradient(circle at 50% 38%, hsla(${h},${s}%,46%,.55), transparent 68%), ${pattern(h, s)}`;
  img.style.height = `${Math.round(maxH)}px`;
}

window.fitTall = fitTall;
let t = 0;
window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => document.querySelectorAll('img.main-img').forEach((i) => i.complete && fitTall(i)), 250); });
