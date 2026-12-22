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

// profiles table se Pro expiry. Row na mile ya koi field na ho to bhi crash nahi hota.
export async function getPlanExpiry(sb, userId) {
  const { data, error } = await sb.from('profiles').select('plan_expiry').eq('id', userId).maybeSingle();
  if (error) return { ok: false, error: error.message };
  const until = data?.plan_expiry ? new Date(data.plan_expiry).getTime() : 0;
  return { ok: true, until: Number.isFinite(until) ? until : 0 };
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
