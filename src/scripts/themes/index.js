// Store ka saman ek jagah. Price supabase function me (STORE_PRICE) hai.
import themes from './backgrounds.js';
import borders from './borders.js';
export const PRICE = 9;
export { themes, borders };
export const getUse = () => { try { return JSON.parse(localStorage.getItem('storeUse')) || {}; } catch { return {}; } };
export const setUse = (u) => { localStorage.setItem('storeUse', JSON.stringify(u)); window.dispatchEvent(new Event('storeuse')); };
export const colors = (h) => ({ dark: `hsl(${h},60%,14%)`, mid: `hsl(${h},60%,26%)`, ac: `hsl(${h},95%,68%)`, cr: `hsl(${h},90%,95%)` });

// Store se lagayi hui cheezein
export const active = () => { const u = getUse(); return { theme: themes.find((t) => t.id === u.theme), border: borders.find((b) => b.id === u.border) }; };
