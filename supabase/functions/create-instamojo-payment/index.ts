// User ke liye Instamojo payment link banata hai.
// Deploy: Verify JWT OFF (hum khud token check karte hain).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

// Price sirf yahan tay hota hai
const PLANS: Record<string, { amount: number; days: number; label: string }> = {
  "30days": { amount: 49, days: 30, label: "Posty Pro 30 Days" },
  "90days": { amount: 199, days: 90, label: "Posty Pro 90 Days" },
  "365days": { amount: 99, days: 365, label: "Posty Pro 1 Year Offer" },
};

// Roz dopahar 1:00 se 1:20 (India time, UTC+5:30), server ki ghadi se
const offerOpen = () => {
  const t = (Date.now() + 19800000) % 86400000;
  return t >= 13 * 3600000 && t < 13 * 3600000 + 1200000;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { planId, phone: bodyPhone } = await req.json();
    const plan = Object.hasOwn(PLANS, planId) ? PLANS[planId] : null;
    if (!plan) return json({ error: "Invalid plan" }, 400);
    if (planId === "365days") {
      // Webhook me 365 din set hone ke baad hi secret OFFER_ENABLED=1 lagayein
      if (Deno.env.get("OFFER_ENABLED") !== "1") return json({ error: "Saal wala offer jald chalu hoga." }, 400);
      if (!offerOpen()) return json({ error: "Offer roz dopahar 1:00 se 1:20 baje tak hi milta hai." }, 400);
    }

    // Logged-in user token se pehchano
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: u, error: uErr } = await sb.auth.getUser(token);
    if (uErr || !u?.user) return json({ error: "Pehle login karein" }, 401);
    const user = u.user;
    const meta = user.user_metadata ?? {};

    // Mobile number: pehle request se, warna profile se
    const clean = (v: unknown) => {
      const d = String(v ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
      return /^[6-9]\d{9}$/.test(d) ? d : "";
    };
    const phone = clean(bodyPhone) || clean(meta.custom_contact);
    if (!phone) return json({ error: "PHONE_REQUIRED: Payment ke liye mobile number daalein." }, 400);

    const body = new URLSearchParams({
      purpose: plan.label,
      amount: String(plan.amount),
      buyer_name: String(meta.custom_name ?? meta.full_name ?? meta.name ?? "Posty User"),
      email: user.email ?? "",
      redirect_url: Deno.env.get("SITE_URL")!,
      webhook: `${Deno.env.get("SUPABASE_URL")}/functions/v1/instamojo-webhook`,
      allow_repeated_payments: "false",
    });
    body.set("phone", phone);

    const base = Deno.env.get("INSTAMOJO_BASE") ?? "https://www.instamojo.com/api/1.1";
    const r = await fetch(`${base}/payment-requests/`, {
      method: "POST",
      headers: {
        "X-Api-Key": Deno.env.get("INSTAMOJO_API_KEY")!,
        "X-Auth-Token": Deno.env.get("INSTAMOJO_AUTH_TOKEN")!,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    const data = await r.json();
    if (!r.ok || !data?.payment_request?.longurl) {
      const msg = JSON.stringify(data?.message ?? data);
      console.error("Instamojo error", r.status, msg, "phone sent:", phone.slice(0, 2) + "******" + phone.slice(-2));
      return json({ error: `Instamojo error (${r.status}): ${msg}` }, 400);
    }

    const { error } = await sb.from("payments").insert({
      user_id: user.id,
      plan_id: planId,
      amount: plan.amount,
      payment_request_id: data.payment_request.id,
    });
    if (error) return json({ error: error.message }, 500);

    return json({ paymentUrl: data.payment_request.longurl });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
