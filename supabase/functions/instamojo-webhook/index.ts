// Payment hote hi Instamojo is URL ko khud call karta hai -> yahin Pro activate hota hai.
// Browser band ho ya internet chala jaye, tab bhi Pro mil jaata hai.
// Deploy: Verify JWT OFF.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Sirf din yahan se; paisa payments table wale amount se milaya jata hai
const PLANS: Record<string, { days: number }> = {
  "30days": { days: 30 },
  "90days": { days: 90 },
  "365days": { days: 365 },
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  try {
    const form = await req.formData();
    const payment_id = String(form.get("payment_id") ?? "");
    const payment_request_id = String(form.get("payment_request_id") ?? "");
    const status = String(form.get("status") ?? "");
    if (!payment_id || !payment_request_id) return new Response("missing ids");
    if (status && status !== "Credit") return new Response("ignored");

    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: pay } = await sb.from("payments").select("*").eq("payment_request_id", payment_request_id).maybeSingle();
    if (!pay) return new Response("unknown request");
    if (pay.status === "paid") return new Response("already done");
    const plan = PLANS[pay.plan_id];
    if (!plan) return new Response("unknown plan");

    // Webhook ke data par bharosa nahi: Instamojo se seedha dobara confirm
    const base = Deno.env.get("INSTAMOJO_BASE") ?? "https://www.instamojo.com/api/1.1";
    const r = await fetch(`${base}/payment-requests/${payment_request_id}/${payment_id}/`, {
      headers: {
        "X-Api-Key": Deno.env.get("INSTAMOJO_API_KEY")!,
        "X-Auth-Token": Deno.env.get("INSTAMOJO_AUTH_TOKEN")!,
      },
    });
    const data = await r.json();
    const p = data?.payment_request?.payment;
    // Link bante waqt jo amount tha wahi chahiye (purane ₹99 wale link bhi chalenge)
    if (!r.ok || !p || p.status !== "Credit" || !(Number(p.amount) >= Number(pay.amount))) return new Response("not verified");

    // Sirf ek baar activate ho (dobara webhook aaye to double days na mile)
    const { data: claimed } = await sb.from("payments")
      .update({ status: "paid", payment_id })
      .eq("payment_request_id", payment_request_id).eq("status", "created").select();
    if (!claimed || claimed.length === 0) return new Response("already done");

    const { data: prof } = await sb.from("profiles").select("plan_expiry").eq("id", pay.user_id).maybeSingle();
    const start = Math.max(Date.now(), prof?.plan_expiry ? new Date(prof.plan_expiry).getTime() : 0);
    const plan_expiry = new Date(start + plan.days * 86400000).toISOString();

    const { error } = await sb.from("profiles").update({ plan_expiry }).eq("id", pay.user_id);
    if (error) {
      await sb.from("payments").update({ status: "created" }).eq("payment_request_id", payment_request_id); // retry ho sake
      return new Response(error.message, { status: 500 });
    }
    return new Response("ok");
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
