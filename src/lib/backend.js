// =====================================================================
// BACKEND (Supabase) KA STABLE CODE: login session, Pro status, payment.
// UI / banner / design badalte waqt is file ko chhoona nahi hai.
// UI ko sirf niche ke functions use karne hain, seedha sb.auth ya functions.invoke nahi.
// =====================================================================
export const SUPABASE_URL = 'https://kdctpbmwqfmfrmtfvzqq.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_h1jrG1-_bvFzh5gAO1BLYw_X7FZl9c6';
export const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`;
const PAYMENT_FUNCTION = 'create-instamojo-payment';

export function createBackendClient() {
  if (!(window.supabase && SUPABASE_URL && !SUPABASE_URL.includes('YOUR_PROJECT_ID'))) return null;
  return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Purana / toota hua login (jaise user Supabase se delete ho gaya, ya token kharab hai) khud saaf kar deta hai,
// taaki user ko "login nahi ho raha" na dikhe. Ye sirf is device ka session hatata hai, data nahi.
export async function ensureValidSession(sb) {
  try {
    const { data } = await sb.auth.getSession();
    if (!data?.session) return null;
    const { data: u, error } = await sb.auth.getUser();
    if (error || !u?.user) {
      const st = error?.status;
      const dead = st === 401 || st === 403 || st === 404 || /user_not_found|jwt|not found|invalid/i.test(`${error?.code || ''} ${error?.message || ''}`);
      if (dead) { await sb.auth.signOut({ scope: 'local' }); return null; }
      return data.session; // sirf network problem hai, session rehne do
    }
    return data.session;
  } catch { return null; }
}

// Token 60 second me khatam hone wala ho to pehle naya le lete hain
async function freshToken(sb) {
  let { data } = await sb.auth.getSession();
  let s = data?.session;
  if (!s) return null;
  if (s.expires_at && s.expires_at * 1000 - Date.now() < 60000) {
    const r = await sb.auth.refreshSession();
    s = r.data?.session || s;
  }
  return s?.access_token || null;
}

// Pro expiry: DB me do tarike ke tables mil sakte hain (profiles.plan_expiry ya subscriptions.pro_until).
// Dono padhte hain aur jo zyada door ki date ho wahi lete hain, taaki Pro status sahi dikhe chahe webhook/admin kisi me bhi likhe.
// Koi table / column na ho ya padhne ki permission na ho to usse ignore karte hain (crash nahi).
export async function getPlanExpiry(sb, userId) {
  const ms = (v) => { if (v == null || v === '') return 0; const n = Number(v); const t = Number.isFinite(n) && n > 1e9 ? (n < 1e12 ? n * 1000 : n) : new Date(v).getTime(); return Number.isFinite(t) ? t : 0; };
  const [a, b] = await Promise.all([
    sb.from('profiles').select('plan_expiry').eq('id', userId).maybeSingle().then(r => r, e => ({ error: e })),
    sb.from('subscriptions').select('pro_until').eq('user_id', userId).maybeSingle().then(r => r, e => ({ error: e })),
  ]);
  if (a.error && b.error) return { ok: false, error: `${a.error.message || a.error} | ${b.error.message || b.error}` };
  return { ok: true, until: Math.max(ms(a.data?.plan_expiry), ms(b.data?.pro_until)) };
}

// Login ke baad ya koi bhi galat redirect se URL me error aaye (jaise "Database error granting user") to usko dikha deta hai.
export function readAuthRedirectError() {
  try {
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ''));
    const desc = q.get('error_description') || h.get('error_description');
    const code = q.get('error_code') || h.get('error_code') || q.get('error') || h.get('error');
    if (!desc && !code) return null;
    history.replaceState(null, '', location.pathname);
    return `${(desc || code).replace(/\+/g, ' ')}${code && desc ? ` (${code})` : ''}`;
  } catch { return null; }
}

// Payment link banata hai. Fail ho to Error me saaf wajah aur .code ('AUTH' | 'PHONE_REQUIRED' | 'NETWORK' | 'SERVER') deta hai.
export async function startPaymentRequest(sb, { planId, phone }) {
  const token = await freshToken(sb);
  if (!token) throw Object.assign(new Error('Login expire ho gaya, dobara login karein.'), { code: 'AUTH' });
  const body = JSON.stringify({ planId, phone });
  const headers = { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` };
  let res;
  try {
    res = await fetch(`${FUNCTIONS_URL}/${PAYMENT_FUNCTION}`, { method: 'POST', headers, body });
    if (res.status === 401) { // token purana ho sakta hai: ek baar naya lekar dobara
      const r = await sb.auth.refreshSession();
      const t2 = r.data?.session?.access_token;
      if (t2) res = await fetch(`${FUNCTIONS_URL}/${PAYMENT_FUNCTION}`, { method: 'POST', headers: { ...headers, Authorization: `Bearer ${t2}` }, body });
    }
  } catch {
    throw Object.assign(new Error('Server tak request nahi pahunchi. Internet check karein. (Agar baar baar aaye to Edge Function deploy / CORS check karein.)'), { code: 'NETWORK' });
  }
  let json = null;
  try { json = await res.json(); } catch {}
  if (res.ok && json?.paymentUrl) return json;
  const msg = (typeof json?.error === 'string' ? json.error : json?.error ? JSON.stringify(json.error) : json?.message) || '';
  if (/PHONE_REQUIRED/.test(msg)) throw Object.assign(new Error(msg), { code: 'PHONE_REQUIRED' });
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error('Login session purana ho gaya hai, logout karke dobara login karein.'), { code: 'AUTH' });
  if (res.status === 404) throw Object.assign(new Error('Payment function Supabase me deploy nahi hai (404).'), { code: 'SERVER' });
  throw Object.assign(new Error(msg || `Payment server error (${res.status})`), { code: 'SERVER' });
}

// ---- Razorpay ----
async function razorpayCall(sb, path, payload) {
  const token = await freshToken(sb);
  if (!token) throw Object.assign(new Error('Login expire ho gaya, dobara login karein.'), { code: 'AUTH' });
  let res;
  try {
    res = await fetch(`${FUNCTIONS_URL}/razorpay/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
  } catch {
    throw Object.assign(new Error('Server tak request nahi pahunchi. Internet check karein.'), { code: 'NETWORK' });
  }
  const json = await res.json().catch(() => null);
  if (res.ok && json) return json;
  throw Object.assign(new Error(json?.error || json?.message || `Payment server error (${res.status})`), { code: res.status === 401 ? 'AUTH' : 'SERVER' });
}
export const createRazorpayOrder = (sb, planId) => razorpayCall(sb, 'create-order', { planId });
export const verifyRazorpayPayment = (sb, response) => razorpayCall(sb, 'verify-payment', response);
