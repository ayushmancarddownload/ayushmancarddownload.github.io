import { themes, borders, PRICE, getUse, setUse, colors, framed } from './index.js';
let owned = [];

function preview(item, isBorder) {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 140;
  const g = cv.getContext('2d'); g.scale(2, 2);
  const c = colors(isBorder ? 265 : 215);
  g.fillStyle = c.dark; g.fillRect(0, 0, 160, 70);
  if (!isBorder) { item.draw(g, 160, 70, c); return cv.toDataURL(); }
  g.translate(50, 5); g.scale(.6, .6);
  item.under?.(g, c); g.fillStyle = '#cbd5e1'; g.fill(item.shape); item.deco?.(g, c);
  return cv.toDataURL();
}

function render() {
  const use = getUse();
  const grid = (list, kind) => list.map((it) => {
    const on = use[kind] === it.id;
    const label = on ? 'Lagi hai ✓ (hatayein)' : owned.includes(it.id) ? 'Lagayein' : `₹${PRICE} me Kharidein`;
    return `<div class="border rounded-xl overflow-hidden"><img src="${preview(it, kind === 'border')}" alt="" class="w-full"><p class="text-xs font-bold text-center py-1">${it.name}</p><button data-kind="${kind}" data-id="${it.id}" class="w-full py-2 text-xs font-bold ${on ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-gray-900'}">${label}</button></div>`;
  }).join('');
  document.getElementById('storeBody').innerHTML = `<h3 class="font-bold mb-2">Themes</h3><div class="grid grid-cols-2 gap-2 mb-4">${grid(themes, 'theme')}</div><h3 class="font-bold mb-2">Profile Borders</h3><div class="grid grid-cols-2 gap-2">${grid(borders, 'border')}</div>`;
}

window.openStore = async () => {
  document.getElementById('storeModal').classList.remove('hidden');
  render();
  const list = await window.getOwnedItems?.();
  if (list) { owned = list; const u = getUse(); for (const k of ["theme","border"]) if (u[k] && !owned.includes(u[k])) delete u[k]; setUse(u); }
  render();
};

document.getElementById('storeModal')?.addEventListener('click', async (e) => {
  if (e.target.closest('[data-close]')) return e.currentTarget.classList.add('hidden');
  const btn = e.target.closest('button[data-id]');
  if (!btn) return;
  const { kind, id } = btn.dataset;
  const use = getUse();
  if (use[kind] === id) delete use[kind];
  else if (owned.includes(id)) use[kind] = id;
  else {
    btn.disabled = true;
    const ok = await window.buyStoreItem(id);
    btn.disabled = false;
    if (!ok) return;
    owned.push(id); use[kind] = id;
  }
  setUse(use); render();
});
