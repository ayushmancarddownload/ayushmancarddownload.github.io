// Bahut lambi (tall) poster images ko chhota karke poori dikhata hai, aur peeche image ke rang jaisa pattern lagata hai.
// Normal / chhoti images ko bilkul nahi chhoota.
const TALL_RATIO = 1.5; // height / width isse zyada ho to hi "lambi" maani jayegi (4:5 poster = 1.25, 9:16 = 1.78)

function avgColor(img) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; return [r / n, g / n, b / n];
  } catch { return [45, 90, 74]; }
}
function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, df = mx - mn;
  let h = 0, s = 0;
  if (df) { s = l > .5 ? df / (2 - mx - mn) : df / (mx + mn); h = mx === r ? ((g - b) / df) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4; }
  return [Math.round((h * 60 + 360) % 360), s, l];
}
// 90x90 ka tile: halka diamond + dots + tirchi lines, image ke rang me
export function makeTile([h, s, l]) {
  const sat = Math.round(Math.min(s, .6) * 100);
  const baseL = Math.min(.72, Math.max(.22, l * .85));
  const base = `hsl(${h},${sat}%,${Math.round(baseL * 100)}%)`;
  const ink = baseL > .5 ? `hsla(${h},${sat}%,${Math.round((baseL - .22) * 100)}%,.35)` : `hsla(${h},${sat}%,${Math.round((baseL + .22) * 100)}%,.30)`;
  const c = document.createElement('canvas'); c.width = c.height = 90;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 90, 90);
  x.strokeStyle = ink; x.fillStyle = ink; x.lineWidth = 2;
  x.beginPath(); x.moveTo(45, 8); x.lineTo(82, 45); x.lineTo(45, 82); x.lineTo(8, 45); x.closePath(); x.stroke(); // diamond
  x.beginPath(); x.arc(45, 45, 5, 0, 7); x.fill();
  [[0, 0], [90, 0], [0, 90], [90, 90]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); }); // kone ke dots
  x.lineWidth = 1; x.globalAlpha = .6; x.beginPath(); x.moveTo(0, 30); x.lineTo(30, 0); x.moveTo(60, 90); x.lineTo(90, 60); x.stroke();
  return { url: c.toDataURL('image/png'), base };
}

export function fitTallImage(card) {
  const img = card.querySelector('.main-img');
  if (!img) return;
  const run = () => {
    if (card.dataset.tallDone || !img.naturalWidth) return;
    card.dataset.tallDone = '1';
    if (img.naturalHeight / img.naturalWidth <= TALL_RATIO) return; // normal image: kuch nahi
    const wrap = img.parentElement;
    const { url, base } = makeTile(toHsl(avgColor(img)));
    wrap.style.cssText += `;display:flex;justify-content:center;align-items:center;height:min(58vh,520px);overflow:hidden;background-color:${base};background-image:url(${url});background-size:70px 70px;`;
    img.style.cssText += ';width:auto;max-width:100%;height:100%;max-height:none;object-fit:contain;box-shadow:0 0 22px rgba(0,0,0,.35);';
    card.dataset.tall = '1';
  };
  if (img.complete) run(); else img.addEventListener('load', run, { once: true });
}
