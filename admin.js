// ===== admin.js : หลังบ้านแอดมิน (ภาพรวม / สินค้า / คำสั่งซื้อ / สมาชิก / คูปอง) =====
// สิทธิ์ถูกควบคุมที่ฐานข้อมูล (RLS) ไม่ใช่ที่หน้าเว็บนี้ จึงปลอดภัยแม้มีคนแก้โค้ดฝั่งเบราว์เซอร์

const TABS = { dash: "ภาพรวม", prod: "สินค้า", ord: "คำสั่งซื้อ", mem: "สมาชิก", cpn: "คูปอง", rev: "รีวิว" };
const SIZES = ["S", "M", "L", "XL", "XXL"];   // ไซซ์ที่สร้างให้อัตโนมัติตอนเพิ่มสินค้า
const PAYMENT_TH = {
  promptpay: "PromptPay", mobile_banking: "โมบายแบงก์กิ้ง", bank_transfer: "โอนธนาคาร", card: "บัตร", cod: "ปลายทาง",
};
let currentTab = "dash";

const dateTh = value => new Date(value).toLocaleDateString("th-TH");

// =====================================================
// แต่ละแท็บ: ดึงข้อมูล แล้วสร้างหน้าใส่ใน #app
// =====================================================
const tabs = {

  // ----- ภาพรวม -----
  async dash() {
    const report = ok(await sb.rpc("admin_report"));
    const top = report.top.length
      ? "<ol>" + report.top.map(t => `<li>${esc(t.name_th)} — ${t.qty} ชิ้น</li>`).join("") + "</ol>"
      : "<p>ยังไม่มีข้อมูลการขาย</p>";
    $("#app").innerHTML = `
      <div class="stats">
        <div class="card"><small>ยอดขาย (ชำระแล้ว)</small><h2>${B(report.revenue)}</h2></div>
        <div class="card"><small>ออเดอร์ (ไม่รวมที่ยกเลิก)</small><h2>${report.orders}</h2></div>
      </div>
      <h2>สินค้าขายดี</h2>${top}`;
  },

  // ----- สินค้า -----
  async prod() {
    const products = ok(await sb.from("products").select("*,variants(id,color,size,stock)").order("id", { ascending: false }));
    const categories = ok(await sb.from("categories").select("*").order("id"));

    const stockRows = p => p.variants.map(v => `
      <div class="row">
        ${esc(v.color)}/${esc(v.size)}
        <input id="stock${v.id}" type="number" min="0" value="${v.stock}">
        <button class="sm" data-act="saveStock" data-id="${v.id}">บันทึก</button>
      </div>`).join("");

    const productRows = products.map(p => `
      <tr>
        <td>${esc(p.name_th)}${p.is_active ? "" : ' <span class="pill">ซ่อน</span>'}</td>
        <td>${B(p.sale_price || p.price)}</td>
        <td>${stockRows(p)}</td>
        <td><button class="sm" data-act="toggleProduct" data-id="${p.id}" data-show="${p.is_active ? 0 : 1}">${p.is_active ? "ซ่อน" : "แสดง"}</button></td>
      </tr>`).join("");

    $("#app").innerHTML = `
      <form id="newProduct" class="card">
        <h2>เพิ่มสินค้า</h2>
        <div class="two">
          <div>
            <label>ชื่อ (ไทย)</label><input name="name_th" required>
            <label>ชื่อ (อังกฤษ)</label><input name="name_en">
            <label>หมวดหมู่</label>
            <select name="category_id"><option value="">-</option>
              ${categories.map(c => `<option value="${c.id}">${esc(c.name_th)}</option>`).join("")}
            </select>
            <label>รูปสินค้า</label><input name="file" type="file" accept="image/*">
          </div>
          <div>
            <label>ราคา (บาท)</label><input name="price" type="number" min="0" required>
            <label>ราคาลด (ไม่บังคับ)</label><input name="sale_price" type="number" min="0">
            <label>สี (คั่นด้วย , )</label><input name="colors" placeholder="ครีม,ดำ" required>
            <label>สต็อกต่อไซซ์ (${SIZES[0]}–${SIZES[SIZES.length - 1]})</label><input name="stock" type="number" min="0" value="10">
          </div>
        </div>
        <p><button class="btn">เพิ่มสินค้า</button></p>
      </form>
      <div class="scroll"><table>
        <tr><th>สินค้า</th><th>ราคา</th><th>สต็อก</th><th></th></tr>
        ${productRows}
      </table></div>`;
  },

  // ----- คำสั่งซื้อ -----
  async ord() {
    const orders = ok(await sb.from("orders")
      .select("*,profiles(email),payments(method,status)")
      .order("id", { ascending: false }).limit(200));

    const rows = orders.map(o => {
      const payment = o.payments[0] || {};
      const statusOptions = Object.keys(STATUS_TH)
        .map(k => `<option value="${k}" ${k === o.status ? "selected" : ""}>${STATUS_TH[k]}</option>`).join("");
      return `
        <tr>
          <td>${o.id}</td>
          <td>${esc(o.profiles?.email)}<br><small>${esc(o.ship_name)} ${esc(o.ship_phone)}<br>${esc(o.ship_address)}</small></td>
          <td>${B(o.total)}</td>
          <td>${esc(PAYMENT_TH[payment.method] || "")}<br><small>${esc(payment.status)}</small></td>
          <td class="row">
            <select id="status${o.id}">${statusOptions}</select>
            <input id="tracking${o.id}" placeholder="เลขพัสดุ" value="${esc(o.tracking_no || "")}">
            <button class="sm" data-act="saveOrder" data-id="${o.id}">บันทึก</button>
          </td>
        </tr>`;
    }).join("");

    $("#app").innerHTML = `
      <div class="scroll"><table>
        <tr><th>#</th><th>ลูกค้า / จัดส่ง</th><th>ยอด</th><th>ชำระ</th><th>สถานะ / เลขพัสดุ</th></tr>
        ${rows}
      </table></div>`;
  },

  // ----- สมาชิก -----
  async mem() {
    const members = ok(await sb.from("profiles").select("*").order("created_at", { ascending: false }).limit(500));
    const rows = members.map(m => `
      <tr>
        <td>${esc(m.email)}${m.role === "admin" ? ' <span class="pill">admin</span>' : ""}</td>
        <td>${esc(m.name)}</td><td>${esc(m.phone)}</td><td>${dateTh(m.created_at)}</td>
      </tr>`).join("");
    $("#app").innerHTML = `
      <div class="scroll"><table>
        <tr><th>อีเมล</th><th>ชื่อ</th><th>โทร</th><th>สมัคร</th></tr>${rows}
      </table></div>`;
  },

  // ----- รีวิว (ตรวจและลบรีวิวที่ไม่เหมาะสม) -----
  async rev() {
    const reviews = ok(await sb.from("reviews")
      .select("id,rating,body,created_at,products(name_th),profiles(email)")
      .order("id", { ascending: false }).limit(100));
    const rows = reviews.map(r => `
      <tr>
        <td>${esc(r.products?.name_th)}</td>
        <td>${"★".repeat(r.rating)}</td>
        <td>${esc(r.body)}<br><small>${esc(r.profiles?.email)} · ${dateTh(r.created_at)}</small></td>
        <td><button class="sm" data-act="deleteReview" data-id="${r.id}">ลบ</button></td>
      </tr>`).join("");
    $("#app").innerHTML = reviews.length
      ? `<div class="scroll"><table><tr><th>สินค้า</th><th>คะแนน</th><th>รีวิว</th><th></th></tr>${rows}</table></div>`
      : "<p>ยังไม่มีรีวิว</p>";
  },

  // ----- คูปอง -----
  async cpn() {
    const coupons = ok(await sb.from("coupons").select("*").order("id", { ascending: false }));
    const rows = coupons.map(c => `
      <tr>
        <td>${esc(c.code)}</td>
        <td>${c.percent_off ? c.percent_off + "%" : ""} ${c.amount_off ? B(c.amount_off) : ""}</td>
        <td>${B(c.min_total)}</td>
        <td>${c.used}/${c.max_uses || "∞"}</td>
      </tr>`).join("");
    $("#app").innerHTML = `
      <form id="newCoupon" class="card">
        <h2>สร้างคูปอง</h2>
        <div class="row">
          <input name="code" placeholder="CODE" required style="width:130px">
          <input name="percent_off" type="number" placeholder="ลด %">
          <input name="amount_off" type="number" placeholder="ลด บาท">
          <input name="min_total" type="number" placeholder="ขั้นต่ำ">
          <input name="max_uses" type="number" placeholder="ใช้ได้กี่ครั้ง">
          <input name="expires_at" type="date">
          <button class="btn">สร้าง</button>
        </div>
      </form>
      <table><tr><th>โค้ด</th><th>ส่วนลด</th><th>ขั้นต่ำ</th><th>ใช้แล้ว</th></tr>${rows}</table>`;
  },
};

async function showTab() {
  document.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("on", b.dataset.tab === currentTab));
  try { await tabs[currentTab](); } catch (e) { toast(e.message); }
}

// =====================================================
// ปุ่มต่างๆ (data-act="ชื่อ" → ฟังก์ชันที่ชื่อเดียวกัน)
// =====================================================
const actions = {
  async saveStock(btn) {
    const id = btn.dataset.id;
    ok(await sb.from("variants").update({ stock: Number($("#stock" + id).value) }).eq("id", id));
    toast("บันทึกสต็อกแล้ว");
  },
  async toggleProduct(btn) {
    ok(await sb.from("products").update({ is_active: btn.dataset.show === "1" }).eq("id", btn.dataset.id));
    showTab();
  },
  async saveOrder(btn) {
    const id = btn.dataset.id;
    // ฟังก์ชัน admin_set_order ในฐานข้อมูลจัดการ: ยืนยันชำระเงิน + คืนสต็อกเมื่อยกเลิก
    ok(await sb.rpc("admin_set_order", {
      p_id: Number(id), p_status: $("#status" + id).value, p_tracking: $("#tracking" + id).value,
    }));
    toast("บันทึกแล้ว");
  },
  async deleteReview(btn) {
    if (!confirm("ลบรีวิวนี้?")) return;
    ok(await sb.from("reviews").delete().eq("id", btn.dataset.id));
    showTab();
  },
};

document.addEventListener("click", async e => {
  const tabButton = e.target.closest("[data-tab]");
  if (tabButton) { currentTab = tabButton.dataset.tab; return showTab(); }
  const button = e.target.closest("[data-act]");
  if (!button || !actions[button.dataset.act]) return;
  try { await actions[button.dataset.act](button); } catch (err) { toast(err.message); }
});

// =====================================================
// ฟอร์มต่างๆ (id ของฟอร์ม → สิ่งที่ทำ)
// =====================================================
const forms = {

  // เพิ่มสินค้า: สร้างสินค้า → อัปโหลดรูป (ถ้ามี) → สร้างตัวเลือกสี x ไซซ์
  async newProduct(d) {
    const product = ok(await sb.from("products").insert({
      name_th: d.name_th, name_en: d.name_en,
      category_id: d.category_id || null,
      price: Number(d.price), sale_price: d.sale_price ? Number(d.sale_price) : null,
    }).select("id").single());

    if (d.file && d.file.size) {
      const safeName = d.file.name.replace(/[^\w.-]/g, "_");
      const path = `${product.id}/${Date.now()}-${safeName}`;
      ok(await sb.storage.from("products").upload(path, d.file));
      const url = sb.storage.from("products").getPublicUrl(path).data.publicUrl;
      ok(await sb.from("product_images").insert({ product_id: product.id, url }));
    }

    const colors = d.colors.split(",").map(s => s.trim()).filter(Boolean);
    const variants = colors.flatMap(color =>
      SIZES.map(size => ({ product_id: product.id, color, size, stock: Number(d.stock) || 0 })));
    ok(await sb.from("variants").insert(variants));
    toast("เพิ่มสินค้าแล้ว");
  },

  async newCoupon(d) {
    const numberOrNull = key => (d[key] ? Number(d[key]) : null);
    ok(await sb.from("coupons").insert({
      code: d.code.toUpperCase(),
      percent_off: numberOrNull("percent_off"), amount_off: numberOrNull("amount_off"),
      min_total: Number(d.min_total) || 0, max_uses: numberOrNull("max_uses"),
      expires_at: d.expires_at || null,
    }));
    toast("สร้างคูปองแล้ว");
  },
};

document.addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target;
  try {
    await forms[form.id](Object.fromEntries(new FormData(form)));
    showTab();
  } catch (err) {
    toast(err.message);
  }
});

// =====================================================
// เริ่มต้น: ตรวจว่าเป็นแอดมินก่อนแสดงหน้า
// =====================================================
async function init() {
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) throw new Error("not logged in");
    const me = ok(await sb.from("profiles").select("role").eq("id", session.user.id).single());
    if (me.role !== "admin") throw new Error("not admin");
  } catch {
    $("#app").innerHTML = '<p>ต้องเข้าสู่ระบบด้วยบัญชีแอดมิน <a href="account.html">เข้าสู่ระบบ</a></p>';
    return;
  }
  $("#tabs").innerHTML = Object.entries(TABS)
    .map(([key, label]) => `<button class="sm" data-tab="${key}">${label}</button>`).join("");
  showTab();
}
init();
