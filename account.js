// ===== account.js : หน้าบัญชีสมาชิก (สมัคร / เข้าสู่ระบบ / ลืมรหัสผ่าน / โปรไฟล์ / ประวัติสั่งซื้อ) =====
// ข้อความภาษาไทยอยู่ในโค้ดตรงนี้ได้เลย แก้คำได้ตามต้องการ

const app = $("#app");
let userId = null;   // id ของผู้ใช้ที่ล็อกอินอยู่

// ---------- หน้าจอต่างๆ ----------
function showAuthForms() {
  app.innerHTML = `
    <div class="two">
      <form id="login">
        <h2>เข้าสู่ระบบ</h2>
        <label>อีเมล</label><input name="email" type="email" required>
        <label>รหัสผ่าน</label><input name="password" type="password">
        <p>
          <button class="btn">เข้าสู่ระบบ</button>
          <button type="button" class="sm" data-act="forgot">ลืมรหัสผ่าน</button>
        </p>
        <p><small>ลืมรหัสผ่าน: กรอกอีเมลแล้วกดปุ่ม ระบบจะส่งลิงก์ตั้งรหัสใหม่ให้</small></p>
      </form>

      <form id="register">
        <h2>สมัครสมาชิก</h2>
        <label>ชื่อ</label><input name="name">
        <label>เบอร์โทร</label><input name="phone">
        <label>อีเมล</label><input name="email" type="email" required>
        <label>รหัสผ่าน (8 ตัวขึ้นไป)</label><input name="password" type="password" minlength="8" required>
        <p><button class="btn">สมัครสมาชิก</button></p>
      </form>
    </div>`;
}

function showNewPasswordForm() {   // แสดงหลังกดลิงก์ในอีเมลลืมรหัสผ่าน
  app.innerHTML = `
    <form id="newPassword">
      <h2>ตั้งรหัสผ่านใหม่</h2>
      <label>รหัสผ่านใหม่ (8 ตัวขึ้นไป)</label><input name="password" type="password" minlength="8" required>
      <p><button class="btn">บันทึก</button></p>
    </form>`;
}

function orderHtml(order) {
  const items = order.order_items.map(i => {
    const v = i.variants || {};
    return `<li>${esc(v.products?.name_th)} ${esc(v.color)}/${esc(v.size)} ×${i.qty}</li>`;
  }).join("");
  const tracking = order.tracking_no ? ` · เลขพัสดุ ${esc(order.tracking_no)}` : "";
  return `
    <div class="card">
      <b>#${order.id}</b> · ${new Date(order.created_at).toLocaleDateString("th-TH")}
      · <span class="pill">${esc(STATUS_TH[order.status])}</span> · ${B(order.total)}<br>
      <small>ขนส่ง ${esc(order.carrier)}${tracking}</small>
      <ul>${items}</ul>
    </div>`;
}

async function showAccount() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return showAuthForms();
  userId = session.user.id;

  const me = ok(await sb.from("profiles").select("*").eq("id", userId).single());
  const orders = ok(await sb.from("orders")
    .select("*,order_items(qty,variants(color,size,products(name_th)))")
    .eq("user_id", userId).order("id", { ascending: false }));

  app.innerHTML = `
    <h1>บัญชีของฉัน</h1>
    <form id="profile">
      <label>อีเมล</label><input value="${esc(me.email)}" disabled>
      <label>ชื่อ</label><input name="name" value="${esc(me.name)}">
      <label>เบอร์โทร</label><input name="phone" value="${esc(me.phone)}">
      <p>
        <button class="btn">บันทึก</button>
        <button type="button" class="btn ghost" data-act="logout">ออกจากระบบ</button>
      </p>
    </form>
    <h2>ประวัติและสถานะการสั่งซื้อ</h2>
    ${orders.length ? orders.map(orderHtml).join("") : "<p>ยังไม่มีคำสั่งซื้อ</p>"}`;
}

// ---------- ส่งฟอร์ม: ชื่อฟอร์ม (id) → สิ่งที่ทำ ----------
const forms = {
  async login(d) {
    ok(await sb.auth.signInWithPassword({ email: d.email, password: d.password }));
  },
  async register(d) {
    const result = ok(await sb.auth.signUp({
      email: d.email, password: d.password,
      options: { data: { name: d.name, phone: d.phone } },
    }));
    if (!result.session) return "stop:สมัครแล้ว กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ";   // เปิด Confirm email ไว้
  },
  async profile(d) {
    ok(await sb.from("profiles").update({ name: d.name, phone: d.phone }).eq("id", userId));
    return "stop:บันทึกแล้ว";
  },
  async newPassword(d) {
    ok(await sb.auth.updateUser({ password: d.password }));
    toast("เปลี่ยนรหัสผ่านแล้ว");
  },
};

document.addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form));
  try {
    const result = await forms[form.id](data);
    if (typeof result === "string" && result.startsWith("stop:")) return toast(result.slice(5));  // แจ้งข้อความแล้วไม่โหลดหน้าใหม่
    await showAccount();
  } catch (err) {
    toast(err.message);
  }
});

// ---------- ปุ่มต่างๆ ----------
const actions = {
  async logout() {
    await sb.auth.signOut();
    showAccount();
  },
  async forgot() {
    const email = $("#login [name=email]").value;
    if (!email) return toast("กรอกอีเมลก่อน");
    ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
    toast("ส่งลิงก์ตั้งรหัสใหม่ไปที่อีเมลแล้ว");
  },
};

document.addEventListener("click", async e => {
  const button = e.target.closest("[data-act]");
  if (!button || !actions[button.dataset.act]) return;
  try { await actions[button.dataset.act](); } catch (err) { toast(err.message); }
});

sb.auth.onAuthStateChange(event => {
  if (event === "PASSWORD_RECOVERY") showNewPasswordForm();
});
showAccount().catch(err => toast(err.message));
