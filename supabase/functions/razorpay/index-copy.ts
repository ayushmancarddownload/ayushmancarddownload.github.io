// Razorpay ka poora backend ek hi function me.
//   POST /functions/v1/razorpay/create-order    -> order banata hai
//   POST /functions/v1/razorpay/verify-payment  -> signature jaanch kar Pro activate
//   POST /functions/v1/razorpay/webhook         -> browser band ho jaye tab bhi Pro mile
// Deploy: Verify JWT OFF (token hum khud check karte hain).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

// Price sirf server par (rupaye me).
const PLANS: Record<string, { amount: number; days: number; label: string }> = {
  "30days": { amount: 49, days: 30, label: "Posty Pro 30 Days" },
  "90days": { amount: 199, days: 90, label: "Posty Pro 90 Days" },
};

const STORE_PRICE = 9; // store ka har item (rupaye)
const ITEM = /^(theme|border)-[a-z0-9-]{1,30}$/;

const env = (k: string) => (Deno.env.get(k) ?? "").trim(); // paste ke space hata do
const db = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

const rzp = (path: string, body?: unknown) =>
  fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + btoa(`${env("RAZORPAY_KEY_ID")}:${env("RAZORPAY_KEY_SECRET")}`),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

async function hmacHex(message: string, secret: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function getUser(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data, error } = await db().auth.getUser(token);
  return error ? null : data?.user ?? null;
}

// Razorpay se seedha confirm karke Pro deta hai. Ek order par sirf ek baar.
async function activate(orderId: string, paymentId: string): Promise<{ ok: boolean; status: number; error?: string }> {
  const sb = db();
  const { data: pay, error: findErr } = await sb.from("payments").select("*").eq("payment_request_id", orderId).maybeSingle();
  if (findErr) return { ok: false, status: 500, error: findErr.message };
  if (!pay) return { ok: false, status: 400, error: "Order nahi mila" };
  if (pay.status === "paid") return { ok: true, status: 200 };
  const isItem = String(pay.plan_id).startsWith("item:");
  const plan = isItem ? { days: 0 } : PLANS[pay.plan_id];
  if (!plan) return { ok: false, status: 400, error: "Unknown plan" };

  let r = await rzp(`/payments/${encodeURIComponent(paymentId)}`);
  let p = await r.json();
  if (!r.ok) return { ok: false, status: 500, error: "Razorpay se payment check nahi ho paya" };
  if (p.order_id !== orderId || p.amount < Math.round(Number(pay.amount) * 100)) {
    return { ok: false, status: 400, error: "Payment match nahi hua" };
  }
  // Auto-capture band ho to khud capture karein, warna paisa wapas chala jata hai
  if (p.status === "authorized") {
    r = await rzp(`/payments/${encodeURIComponent(paymentId)}/capture`, { amount: p.amount, currency: p.currency });
    p = r.ok ? await r.json() : await (await rzp(`/payments/${encodeURIComponent(paymentId)}`)).json();
  }
  if (p.status !== "captured") return { ok: false, status: 400, error: "Payment abhi poora nahi hua" };

  const { data: claimed, error: claimErr } = await sb.from("payments")
    .update({ status: "paid", payment_id: paymentId })
    .eq("payment_request_id", orderId).eq("status", "created").select();
  if (claimErr) return { ok: false, status: 500, error: claimErr.message };
  if (!claimed?.length) return { ok: true, status: 200 };
  if (isItem) return { ok: true, status: 200 }; // item ke liye din nahi badhte

  const { data: prof } = await sb.from("profiles").select("plan_expiry").eq("id", pay.user_id).maybeSingle();
  const start = Math.max(Date.now(), prof?.plan_expiry ? new Date(prof.plan_expiry).getTime() : 0);
  const plan_expiry = new Date(start + plan.days * 86400000).toISOString();
  const { data: updated, error } = await sb.from("profiles").update({ plan_expiry }).eq("id", pay.user_id).select("id");
  if (error || !updated?.length) {
    await sb.from("payments").update({ status: "created" }).eq("payment_request_id", orderId); // retry ho sake
    return { ok: false, status: 500, error: error?.message ?? "Profile nahi mili" };
  }
  return { ok: true, status: 200 };
}

async function createOrder(req: Request) {
  const { planId: pid, itemId } = await req.json().catch(() => ({}));
  const isItem = typeof itemId === "string" && ITEM.test(itemId);
  const planId = isItem ? `item:${itemId}` : pid;
  const plan = isItem ? { amount: STORE_PRICE, label: "Posty Store item" } : Object.hasOwn(PLANS, planId) ? PLANS[planId] : null;
  if (!plan) return json({ error: "Invalid plan" }, 400);
  const user = await getUser(req);
  if (!user) return json({ error: "Pehle login karein" }, 401);

  // Test key par nakli payment se Pro mil jata hai, isliye sirf aapka apna email
  if (env("RAZORPAY_KEY_ID").startsWith("rzp_test_") && user.email !== env("RAZORPAY_TEST_EMAIL")) {
    return json({ error: "Razorpay abhi test mode me hai." }, 403);
  }

  const amount = plan.amount * 100; // paise
  if (amount < 100) return json({ error: "Amount kam se kam 100 paise hona chahiye" }, 400);

  const r = await rzp("/orders", {
    amount,
    currency: "INR",
    receipt: `posty_${Date.now()}`,
    notes: { user_id: user.id, plan_id: planId },
  });
  const order = await r.json();
  if (r.status === 401) return json({ error: "Razorpay keys galat hain" }, 401);
  if (!r.ok || !order.id) {
    console.error("Razorpay order error", r.status, JSON.stringify(order));
    return json({ error: order?.error?.description ?? "Razorpay order nahi bana" }, 500);
  }

  // Wahi payments table: payment_request_id me Razorpay order_id
  const { error } = await db().from("payments").insert({
    user_id: user.id,
    plan_id: planId,
    amount: plan.amount,
    payment_request_id: order.id,
  });
  if (error) return json({ error: error.message }, 500);

  return json({ order_id: order.id, amount, currency: "INR", key_id: env("RAZORPAY_KEY_ID"), description: plan.label });
}

async function verifyPayment(req: Request) {
  const { razorpay_order_id: o, razorpay_payment_id: p, razorpay_signature: s } = await req.json().catch(() => ({}));
  if (!o || !p || !s) return json({ error: "Missing fields" }, 400);
  const expected = await hmacHex(`${o}|${p}`, env("RAZORPAY_KEY_SECRET"));
  if (!safeEqual(expected, String(s))) return json({ error: "Signature mismatch" }, 400);
  const res = await activate(String(o), String(p));
  return res.ok ? json({ success: true }) : json({ error: res.error }, res.status);
}

// ---- ₹1 me 3 mahine, phir Razorpay plan (₹209 har 3 mahine) auto-pay ----
const TRIAL = "trial1"; // payments table me plan_id
const DAY = 86400000;

const testBlocked = (email?: string) =>
  env("RAZORPAY_KEY_ID").startsWith("rzp_test_") && email !== env("RAZORPAY_TEST_EMAIL");

async function currentExpiry(userId: string) {
  const { data, error } = await db().from("profiles").select("plan_expiry").eq("id", userId).maybeSingle();
  if (error || !data) throw new Error(error?.message ?? "Profile nahi mili");
  return data.plan_expiry ? new Date(data.plan_expiry).getTime() : 0;
}

async function setExpiry(userId: string, ms: number) {
  const { data, error } = await db().from("profiles")
    .update({ plan_expiry: new Date(ms).toISOString() }).eq("id", userId).select("id");
  if (error || !data?.length) throw new Error(error?.message ?? "Profile nahi mili");
}

async function usedTrial(userId: string) {
  const { data, error } = await db().from("payments").select("payment_request_id")
    .eq("user_id", userId).eq("plan_id", TRIAL).eq("status", "paid");
  if (error) throw new Error(error.message);
  return data ?? [];
}

async function activateTrial(subId: string, paymentId?: string) {
  const sb = db();
  const { data: claimed, error } = await sb.from("payments")
    .update({ status: "paid", ...(paymentId ? { payment_id: paymentId } : {}) })
    .eq("payment_request_id", subId).eq("plan_id", TRIAL).eq("status", "created").select();
  if (error) throw new Error(error.message);
  if (!claimed?.length) return; // pehle hi ho chuka
  try {
    const userId = claimed[0].user_id;
    // Ek account par offer ek hi baar: dusri subscription ho to days nahi, auto-pay bhi band
    if ((await usedTrial(userId)).some((r) => r.payment_request_id !== subId)) {
      const c = await rzp(`/subscriptions/${subId}/cancel`, { cancel_at_cycle_end: 0 });
      if (!c.ok) console.error("Duplicate subscription cancel fail", subId);
      return;
    }
    await setExpiry(userId, Math.max(Date.now(), await currentExpiry(userId)) + 90 * DAY);
  } catch (e) {
    await sb.from("payments").update({ status: "created" }).eq("payment_request_id", subId);
    throw e;
  }
}

// Offer ki asli samay seema: pehli baar dikhne se 24 ghante. app_metadata ko user badal nahi sakta.
const OFFER_HOURS = 24;
async function offerUntil(user: any): Promise<number> {
  const saved = Number(user.app_metadata?.offer_until);
  if (saved) return saved;
  const until = Date.now() + OFFER_HOURS * 3600000;
  const { error } = await db().auth.admin.updateUserById(user.id, { app_metadata: { offer_until: until } });
  if (error) throw new Error(error.message);
  return until;
}

async function offerStatus(req: Request) {
  const user = await getUser(req);
  if (!user) return json({ error: "Pehle login karein" }, 401);
  if (testBlocked(user.email) || (await usedTrial(user.id)).length) return json({ eligible: false });
  const left = (await offerUntil(user)) - Date.now();
  return json({ eligible: left > 0, ms_left: Math.max(0, left) });
}

async function ownedItems(req: Request) {
  const user = await getUser(req);
  if (!user) return json({ error: "Pehle login karein" }, 401);
  const { data, error } = await db().from("payments").select("plan_id").eq("user_id", user.id).eq("status", "paid").like("plan_id", "item:%");
  if (error) return json({ error: error.message }, 500);
  return json({ items: (data ?? []).map((r) => r.plan_id.slice(5)) });
}

async function createSubscription(req: Request) {
  const user = await getUser(req);
  if (!user) return json({ error: "Pehle login karein" }, 401);
  if (testBlocked(user.email)) return json({ error: "Razorpay abhi test mode me hai." }, 403);
  if (!env("RAZORPAY_PLAN_ID")) return json({ error: "RAZORPAY_PLAN_ID secret set nahi hai" }, 500);
  if ((await usedTrial(user.id)).length) return json({ error: "₹1 wala offer ek account par ek hi baar milta hai." }, 400);

  if (Date.now() > await offerUntil(user)) return json({ error: "Ye offer khatam ho chuka hai." }, 400);

  // Pehla ₹209 tab katega jab ₹1 wale 3 mahine (aur bacha hua Pro) khatam hoga
  const startAt = Math.max(Date.now(), await currentExpiry(user.id)) + 90 * DAY;
  const r = await rzp("/subscriptions", {
    plan_id: env("RAZORPAY_PLAN_ID"),
    total_count: 40,
    start_at: Math.floor(startAt / 1000),
    customer_notify: 1,
    addons: [{ item: { name: "Posty Pro 3 mahine", amount: 100, currency: "INR" } }],
    notes: { user_id: user.id },
  });
  const s = await r.json();
  if (r.status === 401) return json({ error: "Razorpay keys galat hain" }, 401);
  if (!r.ok || !s.id) {
    console.error("Razorpay subscription error", r.status, JSON.stringify(s));
    return json({ error: s?.error?.description ?? "Subscription nahi bana" }, 500);
  }
  const { error } = await db().from("payments").insert({ user_id: user.id, plan_id: TRIAL, amount: 1, payment_request_id: s.id });
  if (error) return json({ error: error.message }, 500);
  return json({ subscription_id: s.id, key_id: env("RAZORPAY_KEY_ID") });
}

async function invoicePaid(subId: string, paymentId: string) {
  for (let i = 0; i < 4; i++) { // invoice banne me kuch second lag sakte hain
    const r = await rzp(`/invoices?subscription_id=${encodeURIComponent(subId)}`);
    const list = await r.json();
    if (!r.ok) {
      console.error("Invoice check fail", r.status, JSON.stringify(list));
      return false;
    }
    if (list.items?.some((x: any) => x.payment_id === paymentId && x.status === "paid")) return true;
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  return false;
}

async function verifySubscription(req: Request) {
  const { razorpay_subscription_id: id, razorpay_payment_id: p, razorpay_signature: sig } = await req.json().catch(() => ({}));
  if (!id || !p || !sig) return json({ error: "Missing fields" }, 400);
  const expected = await hmacHex(`${p}|${id}`, env("RAZORPAY_KEY_SECRET"));
  if (!safeEqual(expected, String(sig))) {
    // Backup: Razorpay se seedha confirm karein ki yahi payment isi subscription ka paid invoice hai
    console.warn("Subscription signature mismatch", id, p);
    if (!(await invoicePaid(String(id), String(p)))) {
      return json({ error: "Payment confirm nahi ho paya. Thodi der me page refresh karein." }, 400);
    }
  }
  const r = await rzp(`/payments/${encodeURIComponent(p)}`);
  const pay = await r.json();
  if (!r.ok || !["captured", "authorized"].includes(pay.status) || pay.amount < 100) {
    return json({ error: "Payment abhi poora nahi hua" }, 400);
  }
  await activateTrial(String(id), String(p));
  return json({ success: true });
}

async function cancelSubscription(req: Request) {
  const user = await getUser(req);
  if (!user) return json({ error: "Pehle login karein" }, 401);
  const rows = await usedTrial(user.id);
  if (!rows.length) return json({ error: "Aapke account par koi auto-pay nahi hai." }, 400);
  for (const row of rows) {
    const path = `/subscriptions/${row.payment_request_id}`;
    const s = await (await rzp(path)).json();
    if (["cancelled", "completed", "expired"].includes(s.status)) continue;
    const r = await rzp(`${path}/cancel`, { cancel_at_cycle_end: 0 });
    if (!r.ok) return json({ error: "Cancel nahi ho paya, thodi der me dobara try karein." }, 500);
  }
  return json({ success: true }); // Pro apni validity tak chalta rahega
}

// Auto-pay ke events. Dobara aayein tab bhi din double nahi hote.
async function subscriptionEvent(event: any) {
  const s = event.payload?.subscription?.entity;
  if (!s?.id) return;
  if (event.event === "subscription.authenticated") {
    // Browser band ho gaya ho: ₹1 kat chuka hai to Pro de dein
    const r = await rzp(`/invoices?subscription_id=${encodeURIComponent(s.id)}`);
    const list = await r.json();
    if (!r.ok) throw new Error("Invoice check fail");
    if (list.items?.some((i: any) => i.status === "paid")) await activateTrial(s.id);
    return;
  }
  // subscription.charged: ₹209 kata, is cycle ke ant tak Pro (+3 din)
  const userId = s.notes?.user_id;
  if (!userId || !s.current_end) return;
  const until = s.current_end * 1000 + 3 * DAY;
  if (until > await currentExpiry(userId)) await setExpiry(userId, until);
}

async function webhook(req: Request) {
  const secret = env("RAZORPAY_WEBHOOK_SECRET");
  if (!secret) return new Response("webhook secret not set", { status: 500 });
  const raw = await req.text();
  const expected = await hmacHex(raw, secret);
  if (!safeEqual(expected, req.headers.get("x-razorpay-signature") ?? "")) return new Response("bad signature", { status: 400 });
  const event = JSON.parse(raw);
  if (event.event === "subscription.authenticated" || event.event === "subscription.charged") {
    await subscriptionEvent(event);
    return new Response("ok");
  }
  if (event.event !== "payment.captured" && event.event !== "order.paid") return new Response("ignored");
  const p = event.payload?.payment?.entity;
  if (!p?.order_id || !p?.id) return new Response("ignored");
  const res = await activate(p.order_id, p.id);
  // 500 par Razorpay dobara bhejta hai; baaki cases me retry ka fayda nahi
  return new Response(res.ok ? "ok" : res.error, { status: res.status >= 500 ? 500 : 200 });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const route = new URL(req.url).pathname.split("/").pop();
  try {
    if (route === "create-order") return await createOrder(req);
    if (route === "verify-payment") return await verifyPayment(req);
    if (route === "owned") return await ownedItems(req);
    if (route === "offer-status") return await offerStatus(req);
    if (route === "create-subscription") return await createSubscription(req);
    if (route === "verify-subscription") return await verifySubscription(req);
    if (route === "cancel-subscription") return await cancelSubscription(req);
    if (route === "webhook") return await webhook(req);
    return json({ error: "Not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "Server error" }, 500);
  }
});
