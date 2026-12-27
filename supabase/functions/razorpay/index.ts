// Razorpay ka poora backend ek hi function me (Instamojo wale functions ko ye nahi chhoota).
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

// Price sirf server par (rupaye me). create-instamojo-payment wale PLANS se same rakhein.
const PLANS: Record<string, { amount: number; days: number; label: string }> = {
  "30days": { amount: 49, days: 30, label: "Posty Pro 30 Days" },
  "90days": { amount: 199, days: 90, label: "Posty Pro 90 Days" },
  "365days": { amount: 99, days: 365, label: "Posty Pro 1 Year Offer" },
};

const offerOpen = () => {
  const t = (Date.now() + 19800000) % 86400000;
  return t >= 13 * 3600000 && t < 13 * 3600000 + 1200000;
};

const env = (k: string) => Deno.env.get(k) ?? "";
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
  const plan = PLANS[pay.plan_id];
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
  const { planId } = await req.json().catch(() => ({}));
  const plan = Object.hasOwn(PLANS, planId) ? PLANS[planId] : null;
  if (!plan) return json({ error: "Invalid plan" }, 400);
  if (planId === "365days") {
    if (env("OFFER_ENABLED") !== "1") return json({ error: "Saal wala offer jald chalu hoga." }, 400);
    if (!offerOpen()) return json({ error: "Offer roz dopahar 1:00 se 1:20 baje tak hi milta hai." }, 400);
  }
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

async function webhook(req: Request) {
  const secret = env("RAZORPAY_WEBHOOK_SECRET");
  if (!secret) return new Response("webhook secret not set", { status: 500 });
  const raw = await req.text();
  const expected = await hmacHex(raw, secret);
  if (!safeEqual(expected, req.headers.get("x-razorpay-signature") ?? "")) return new Response("bad signature", { status: 400 });
  const event = JSON.parse(raw);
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
    if (route === "webhook") return await webhook(req);
    return json({ error: "Not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "Server error" }, 500);
  }
});
