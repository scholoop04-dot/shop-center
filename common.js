// ===== common.js : ตัวช่วยที่ทุกหน้าใช้ร่วมกัน =====
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);   // ตัวเชื่อม Supabase

const $ = selector => document.querySelector(selector);                       // $("#id") = หา element
const B = n => Number(n || 0).toLocaleString("en-US") + " บาท";                // 1500 → "1,500 บาท"

// กัน XSS: ครอบข้อมูลจากผู้ใช้/ฐานข้อมูลทุกครั้งก่อนใส่ใน HTML
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const STATUS_TH = {   // สถานะออเดอร์ (ชื่อภาษาอังกฤษตรงกับฐานข้อมูล ห้ามแก้ฝั่งซ้าย)
  pending: "รอชำระเงิน", paid: "ชำระแล้ว", packed: "กำลังแพ็ก",
  shipped: "จัดส่งแล้ว", done: "สำเร็จ", cancelled: "ยกเลิก",
};

// ข้อความแจ้งเตือนเล็กๆ ด้านล่างจอ
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.className = "on";
  setTimeout(() => (el.className = ""), 2500);
}

// ห่อผลลัพธ์ของ Supabase: ถ้ามี error ให้โยนทิ้ง ถ้าไม่มีให้ส่งข้อมูลกลับ
function ok(result) {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}
