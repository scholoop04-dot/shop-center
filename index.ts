// omise-webhook : Omise แจ้งผลการชำระเงินมาที่นี่ (ต้อง deploy ด้วย --no-verify-jwt)
// ไม่เชื่อข้อมูลที่ส่งมาใน webhook: ถาม Omise ตรงๆ ด้วย secret key อีกครั้งว่า charge สำเร็จจริงไหม แล้วค่อยยืนยัน
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

Deno.serve(async (req) => {
  try {
    const event = await req.json();
    if (event.key !== "charge.complete") return new Response("ignored");

    const chargeId = String(event.data?.id ?? "");
    if (!/^chrg_[a-z0-9_]+$/i.test(chargeId)) return new Response("bad id", { status: 400 });

    // ตรวจสอบกับ Omise โดยตรง
    const secret = Deno.env.get("OMISE_SECRET_KEY")!;
    const res = await fetch(`https://api.omise.co/charges/${chargeId}`, { headers: { Authorization: "Basic " + btoa(secret + ":") } });
    const charge = await res.json();
    if (charge.object !== "charge") return new Response("charge not found", { status: 400 });

    const orderId = Number(charge.metadata?.order_id);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    if (charge.status === "successful" && charge.paid) {
      const { error } = await admin.rpc("confirm_payment", { p_order: orderId, p_charge: charge.id, p_amount: Math.round(charge.amount / 100) });
      if (error) throw error;
    } else if (["failed", "expired", "reversed"].includes(charge.status)) {
      await admin.from("payments").update({ status: charge.status }).eq("order_id", orderId).eq("provider_ref", charge.id);
    }
    return new Response("ok");
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });     // 500 = ให้ Omise ส่งซ้ำภายหลัง
  }
});
