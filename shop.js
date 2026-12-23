// ===== shop.js : หน้าร้าน (รายการสินค้า → รายละเอียด → ตะกร้า → ชำระเงิน) =====
// แก้ข้อความ → texts.js | แก้ค่าส่ง/ช่องทางชำระเงิน/ไซซ์ → settings.js | ไฟล์นี้คือตรรกะ
// หน้าต่างๆ สลับด้วย #hash: #shop  #product-ID  #cart  #checkout  #pay-เลขออเดอร์

const supabaseReady = !SUPABASE_URL.includes("YOUR-PROJECT");

// ---------- สถานะของหน้าเว็บ ----------
let products = null;          // สินค้าทั้งหมด (โหลดครั้งเดียว)
let categories = [];
let rank = {};                // อันดับขายดี { productId: อันดับ }
let filters = { q: "", cat: "", price: "", sort: "new" };
let selection = {};           // ตัวเลือกในหน้ารายละเอียด { id, color, size, qty, image }
let cart = loadCart();        // [{ v: variantId, q: จำนวน }]
let coupon = "";              // โค้ดที่ใช้อยู่
let couponMessage = "";       // ข้อความ error ของคูปอง
let wishIds = new Set();      // id สินค้าที่อยู่ในรายการโปรด
let wishLoaded = false;
let userId = null;            // id ผู้ใช้ที่ล็อกอิน (null = ยังไม่ล็อกอิน)
let payTimer = null;          // ตัวจับเวลาเช็กสถานะชำระเงิน
let payQr = "";                // รูป QR PromptPay ล่าสุด
let checkoutInfo = null;      // { subtotal, discount } ของหน้าชำระเงิน

// ---------- ตะกร้า (จำไว้ในเบราว์เซอร์) ----------
function loadCart() {
  try { return JSON.parse(localStorage.getItem("vcart2") || "[]"); } catch (_) { return []; }
}
function saveCart() {
  try { localStorage.setItem("vcart2", JSON.stringify(cart)); } catch (_) {}
}

// ---------- ตัวช่วย ----------
const MAX_PER_ITEM = 10;
const productName = p => pick(p.name_th, p.name_en);
const cartCount = () => cart.reduce((sum, c) => sum + c.q, 0);
const sortedImages = p => (p.product_images || []).slice().sort((a, b) => a.sort - b.sort).map(i => i.url);

function photo(p, index = 0) {
  const url = sortedImages(p)[index];
  return url
    ? `<img src="${esc(url)}" alt="${esc(productName(p))}" loading="lazy">`
    : `<div class="noimg">${t("noImage")}</div>`;
}
function priceHtml(p) {
  return B(unitPrice(p)) + (hasDiscount(p) ? `<s>${B(p.price)}</s>` : "");
}
function paymentLabel(pay) {
  return pick(pay.th, pay.en) + (pay.id === "cod" ? ` (+${SETTINGS.codFee})` : "");
}

// คำนวณยอดรวม (แสดงผลเท่านั้น ยอดจริงคำนวณในฐานข้อมูลตอนสั่งซื้อ)
// carrierId = null → ยังไม่เลือกขนส่ง จึงยังไม่บวกค่าส่ง
function calcTotals(subtotal, discount, carrierId, paymentId) {
  const freeShip = !subtotal || subtotal >= SETTINGS.freeShippingOver;
  const shipping = freeShip || !carrierId ? 0 : SETTINGS.carriers[carrierId].fee;
  const cod = paymentId === "cod" ? SETTINGS.codFee : 0;
  return { subtotal, discount, shipping, cod, total: subtotal - discount + shipping + cod };
}
function summaryBox(m, shippingNote) {
  return `
    <div class="sum">
      <h2>${t("summary")}</h2>
      <p><span>${t("subtotal")}</span>${B(m.subtotal)}</p>
      ${m.discount ? `<p><span>${t("discount")}</span>-${B(m.discount)}</p>` : ""}
      <p><span>${t("shipping")}</span>${shippingNote || (m.shipping ? B(m.shipping) : t("free"))}</p>
      ${m.cod ? `<p><span>${t("codFeeLabel")}</span>${B(m.cod)}</p>` : ""}
      <p class="total"><span>${t("total")}</span><b>${B(m.total)}</b></p>
    </div>`;
}

// ---------- เมนูด้านบน ----------
function renderNav() {
  document.documentElement.lang = lang;
  $("#nav").innerHTML = `
    <a class="logo" href="index.html">VELORA</a>
    <a class="l" href="#shop">${t("navShop")}</a>
    <button class="sm" data-act="lang">${lang === "th" ? "EN" : "TH"}</button>
    <a class="sm" href="#wishlist">♡ ${t("wishlist")} (${wishIds.size})</a>
    <a class="sm" href="account.html">${t("account")}</a>
    <a class="sm" href="#cart">${t("cart")} (${cartCount()})</a>`;
}

// ---------- โหลดสินค้า ----------
async function loadProducts() {
  if (products) return;
  const columns = "*,product_images(url,sort),variants(id,color,size,stock)";
  const [productRows, categoryRows] = await Promise.all([
    sb.from("products").select(columns).order("id", { ascending: false }).limit(300).then(ok),
    sb.from("categories").select("*").order("id").then(ok),
  ]);
  products = productRows.filter(p => p.is_active !== false);
  categories = categoryRows;
  try {   // อันดับขายดี (ถ้าล้มเหลวก็ข้ามไป)
    ok(await sb.rpc("best_sellers", { lim: 24 })).forEach((p, i) => (rank[p.id] = i + 1));
  } catch (_) {}
}

// ---------- ตัวสลับหน้า ----------
async function route() {
  renderNav();
  if (!supabaseReady) {
    $("#app").innerHTML = `<p class="muted">${t("setupNeeded")}</p>`;
    return;
  }
  clearInterval(payTimer);                       // หยุดเช็กสถานะชำระเงินเมื่อออกจากหน้าชำระเงิน
  const page = location.hash.slice(1) || "shop";
  const productMatch = page.match(/^product-(\d+)$/);
  const payMatch = page.match(/^pay-(\d+)$/);
  try {
    await loadProducts();
    if (!wishLoaded) { await loadWishlist(); wishLoaded = true; renderNav(); }
    if (productMatch) showProduct(Number(productMatch[1]));
    else if (page === "cart") await showCart();
    else if (page === "checkout") await showCheckout();
    else if (page === "wishlist") showWishlist();
    else if (payMatch) await showPay(Number(payMatch[1]));
    else showShop();
  } catch (e) {
    $("#app").innerHTML = `<p class="muted">${esc(e.message)}</p>`;
  }
  scrollTo(0, 0);
}

// =====================================================
// หน้า 1: รายการสินค้า
// =====================================================
function showShop() {
  const selected = (value, current) => (value === current ? "selected" : "");
  $("#app").innerHTML = `
    <h1>${t("allProducts")}</h1>
    <div class="filters">
      <input id="q" type="search" placeholder="${t("search")}" value="${esc(filters.q)}">
      <select id="cat">
        <option value="">${t("allCats")}</option>
        ${categories.map(c => `<option value="${c.id}" ${selected(String(c.id), filters.cat)}>${esc(pick(c.name_th, c.name_en))}</option>`).join("")}
      </select>
      <select id="price">
        <option value="">${t("anyPrice")}</option>
        <option value="low"  ${selected("low", filters.price)}>${t("priceLow")}</option>
        <option value="mid"  ${selected("mid", filters.price)}>${t("priceMid")}</option>
        <option value="high" ${selected("high", filters.price)}>${t("priceHigh")}</option>
      </select>
      <select id="sort">
        <option value="new"  ${selected("new", filters.sort)}>${t("sortNew")}</option>
        <option value="best" ${selected("best", filters.sort)}>${t("sortBest")}</option>
        <option value="asc"  ${selected("asc", filters.sort)}>${t("sortAsc")}</option>
        <option value="desc" ${selected("desc", filters.sort)}>${t("sortDesc")}</option>
      </select>
    </div>
    <div class="grid" id="grid"></div>`;
  for (const key of ["q", "cat", "price", "sort"]) {
    $("#" + key).oninput = e => { filters[key] = e.target.value; renderGrid(); };
  }
  renderGrid();
}

function shopCard(p) {
  const variants = p.variants || [];
  const soldOut = variants.length > 0 && variants.every(v => v.stock <= 0);
  const on = wishIds.has(p.id);
  return `
    <article class="p">
      <a href="#product-${p.id}">
        <div class="img">${photo(p)}${soldOut ? `<span class="tag">${t("soldOut")}</span>` : ""}</div>
        <h3>${esc(productName(p))}</h3>
      </a>
      <div class="price">${priceHtml(p)}</div>
      <button class="heart ${on ? "on" : ""}" data-act="wish" data-id="${p.id}" aria-label="${t("wishlist")}" aria-pressed="${on}">${on ? "♥" : "♡"}</button>
    </article>`;
}

function matchesPrice(p, range) {
  const price = unitPrice(p);
  if (range === "low") return price < 1000;
  if (range === "mid") return price >= 1000 && price <= 2000;
  if (range === "high") return price > 2000;
  return true;
}
const SORTERS = {
  new:  (a, b) => b.id - a.id,
  asc:  (a, b) => unitPrice(a) - unitPrice(b),
  desc: (a, b) => unitPrice(b) - unitPrice(a),
  best: (a, b) => (rank[a.id] || 99) - (rank[b.id] || 99) || b.id - a.id,
};

function renderGrid() {
  const query = filters.q.trim().toLowerCase();
  const list = products
    .filter(p => !query || ((p.name_th || "") + (p.name_en || "")).toLowerCase().includes(query))
    .filter(p => !filters.cat || String(p.category_id) === filters.cat)
    .filter(p => matchesPrice(p, filters.price))
    .sort(SORTERS[filters.sort]);

  if (!list.length) {
    $("#grid").innerHTML = `<p class="muted">${products.length ? t("noResults") : t("noProducts")}</p>`;
    return;
  }
  $("#grid").innerHTML = list.map(shopCard).join("");
}

// =====================================================
// หน้า 2: รายละเอียดสินค้า
// =====================================================
function showProduct(id) {
  const p = products.find(item => item.id === id);
  if (!p) {
    $("#app").innerHTML = `<p>${t("notFound")} <a class="sm" href="#shop">←</a></p>`;
    return;
  }
  const variants = p.variants || [];
  const colors = [...new Set(variants.map(v => v.color))];

  // เริ่มต้นตัวเลือกเมื่อเปิดสินค้าใหม่ (เลือกสีที่ยังมีของก่อน)
  if (selection.id !== id) {
    const firstInStock = variants.find(v => v.stock > 0) || variants[0] || {};
    selection = { id, color: firstInStock.color, size: null, qty: 1, image: 0 };
  }
  const colorVariants = variants
    .filter(v => v.color === selection.color)
    .sort((a, b) => SETTINGS.sizes.indexOf(a.size) - SETTINGS.sizes.indexOf(b.size));

  // ถ้าไซซ์ที่เลือกหมด/ยังไม่ได้เลือก ให้เลือกไซซ์แรกที่ยังมีของ
  if (!colorVariants.find(v => v.size === selection.size && v.stock > 0)) {
    selection.size = (colorVariants.find(v => v.stock > 0) || {}).size || null;
  }
  const current = colorVariants.find(v => v.size === selection.size);
  const maxQty = Math.min(MAX_PER_ITEM, current ? current.stock : 0);
  selection.qty = Math.max(1, Math.min(selection.qty, maxQty || 1));

  const images = sortedImages(p);
  const description = pick(p.desc_th, p.desc_en) || "";

  $("#app").innerHTML = `
    <p><a class="sm" href="#shop">← ${t("back")}</a></p>
    <div class="two">
      <div>
        <div class="img">${photo(p, selection.image)}</div>
        ${images.length > 1 ? `<div class="thumbs">${images.map((url, i) =>
          `<button class="${i === selection.image ? "on" : ""}" data-act="image" data-v="${i}"><img src="${esc(url)}" alt=""></button>`).join("")}</div>` : ""}
      </div>
      <div>
        <h1>${esc(productName(p))}</h1>
        <p style="font-size:20px">${priceHtml(p)}</p>
        <p><button class="sm" data-act="wish" data-id="${p.id}">${wishLabel(p.id)}</button></p>
        <p>${esc(description)}</p>

        <label>${t("color")}</label>
        <div class="options">${colors.map(c =>
          `<button class="sm ${c === selection.color ? "on" : ""}" data-act="color" data-v="${esc(c)}">${esc(c)}</button>`).join("")}</div>

        <label>${t("size")}</label>
        <div class="options">${colorVariants.map(v =>
          `<button class="sm ${v.size === selection.size ? "on" : ""}" data-act="size" data-v="${v.size}" ${v.stock <= 0 ? "disabled" : ""}>${v.size}</button>`).join("")}</div>

        <label>${t("quantity")}</label>
        <div><button class="sm" data-act="qtyDown">−</button> <b>${selection.qty}</b> <button class="sm" data-act="qtyUp">+</button></div>

        <p><button class="btn full" data-act="add" ${maxQty ? "" : "disabled"}>${maxQty ? t("addToCart") : t("soldOut")}</button></p>
      </div>
    </div>
    <h2 style="margin-top:40px">${t("productReviews")}</h2>
    <div id="reviews" class="muted">…</div>`;

  loadProductReviews(id);
}

const stars = n => "★".repeat(n) + "☆".repeat(5 - n);

async function loadProductReviews(productId) {
  try {
    const list = ok(await sb.rpc("product_reviews", { p_product: productId }));
    const mine = list.find(r => r.mine);
    const average = list.length ? (list.reduce((sum, r) => sum + r.rating, 0) / list.length).toFixed(1) : null;

    // ใครเขียนรีวิวได้: ล็อกอินแล้ว + เคยซื้อและชำระเงินแล้ว (ตรวจที่ฐานข้อมูลอีกชั้นหนึ่ง)
    let form = `<p class="muted">${t("reviewLogin")}</p>`;
    if (userId) {
      const allowed = ok(await sb.rpc("can_review", { p_product: productId }));
      form = allowed ? reviewForm(productId, mine) : `<p class="muted">${t("reviewBuyersOnly")}</p>`;
    }
    const items = list.map(r => `
      <div style="border-top:1px solid var(--line);padding:10px 0">
        <span class="stars">${stars(r.rating)}</span> <small>${esc(r.reviewer)} · ${t("verified")} · ${new Date(r.created_at).toLocaleDateString(lang === "th" ? "th-TH" : "en-GB")}</small>
        <p style="margin:4px 0 0">${esc(r.body)}</p>
      </div>`).join("");
    $("#reviews").innerHTML = (list.length ? `<p class="ok">★ ${average} (${list.length})</p>${items}` : `<p>${t("noReview")}</p>`) + form;
  } catch (e) {
    $("#reviews").textContent = e.message;
  }
}

function reviewForm(productId, mine) {
  const options = [5, 4, 3, 2, 1].map(n =>
    `<option value="${n}" ${mine && mine.rating === n ? "selected" : ""}>${stars(n)}</option>`).join("");
  return `
    <form id="reviewForm" class="card" data-product="${productId}">
      <label>${t("rating")}</label><select name="rating">${options}</select>
      <label>${t("yourReview")}</label><textarea name="body" rows="3" maxlength="1000" required>${esc(mine ? mine.body : "")}</textarea>
      <p><button class="btn">${t("sendReview")}</button></p>
      <small class="muted">${t("reviewReplaces")}</small>
    </form>`;
}

// =====================================================
// หน้า 3: ตะกร้า
// =====================================================
// ดึงรายละเอียดสินค้าในตะกร้าจากฐานข้อมูล และปรับจำนวนไม่ให้เกินสต็อกจริง
async function loadCartLines() {
  if (!cart.length) return [];
  const rows = ok(await sb.from("variants")
    .select("id,color,size,stock,products(id,name_th,name_en,price,sale_price,product_images(url,sort))")
    .in("id", cart.map(c => c.v)));

  const lines = [], kept = [];
  for (const item of cart) {
    const variant = rows.find(r => r.id === item.v);
    if (!variant || !variant.products) continue;                 // สินค้าถูกลบ/ซ่อนแล้ว
    const qty = Math.min(item.q, variant.stock, MAX_PER_ITEM);
    if (qty >= 1) {
      lines.push({ variant, product: variant.products, qty });
      kept.push({ v: item.v, q: qty });
    }
  }
  if (JSON.stringify(kept) !== JSON.stringify(cart)) {
    cart = kept; saveCart(); renderNav(); toast(t("cartAdjusted"));
  }
  return lines;
}
const subtotalOf = lines => lines.reduce((sum, l) => sum + unitPrice(l.product) * l.qty, 0);

// ส่วนลดคูปอง: ถามฐานข้อมูลผ่านฟังก์ชัน preview_coupon (ใช้ได้เฉพาะคนที่ล็อกอิน)
async function getDiscount(subtotal) {
  if (!coupon) return 0;
  try {
    return ok(await sb.rpc("preview_coupon", { p_code: coupon, p_sub: subtotal }));
  } catch (e) {
    couponMessage = e.message; coupon = "";
    return 0;
  }
}

async function showCart() {
  const lines = await loadCartLines();
  const subtotal = subtotalOf(lines);
  const discount = await getDiscount(subtotal);
  const totals = calcTotals(subtotal, discount, null, "");        // ยังไม่เลือกขนส่ง

  if (!lines.length) {
    $("#app").innerHTML = `<h1>${t("cartTitle")}</h1><p>${t("cartEmpty")} <a class="sm" href="#shop">${t("browse")}</a></p>`;
    return;
  }
  const shippingNote = subtotal >= SETTINGS.freeShippingOver ? "" : t("shipAtCheckout");
  $("#app").innerHTML = `
    <h1>${t("cartTitle")}</h1>
    <div class="three">
      <div>
        ${lines.map((l, i) => `
          <div class="line">
            <div class="img">${photo(l.product)}</div>
            <div><b>${esc(productName(l.product))}</b><br><small>${esc(l.variant.color)} · ${l.variant.size} · ${B(unitPrice(l.product))}</small></div>
            <button class="sm" data-act="cartQty" data-i="${i}" data-d="-1">−</button>
            <b>${l.qty}</b>
            <button class="sm" data-act="cartQty" data-i="${i}" data-d="1">+</button>
            <button class="sm" data-act="cartRemove" data-i="${i}" aria-label="${t("remove")}">×</button>
          </div>`).join("")}
        <label>${t("coupon")}</label>
        <div style="display:flex;gap:8px"><input id="couponInput" value="${esc(coupon)}"><button class="btn" data-act="coupon">${t("apply")}</button></div>
        <div class="error">${esc(couponMessage)}</div>
      </div>
      <div>
        ${summaryBox(totals, shippingNote)}
        <p><a class="btn full" href="#checkout">${t("toCheckout")}</a></p>
        <p><small>${t("freeShipNote", { amount: B(SETTINGS.freeShippingOver) })}</small></p>
      </div>
    </div>`;
  couponMessage = "";
}

// =====================================================
// หน้า 4: ชำระเงิน
// =====================================================
const radioValue = name => document.querySelector(`input[name=${name}]:checked`).value;

async function showCheckout() {
  const lines = await loadCartLines();
  if (!lines.length) { location.hash = "cart"; return; }

  const { data: { session } } = await sb.auth.getSession();
  if (!session) {                                   // ต้องล็อกอินก่อนสั่งซื้อ
    $("#app").innerHTML = `
      <h1>${t("checkoutTitle")}</h1>
      <p>${t("loginRequired")}</p>
      <p><a class="btn" href="account.html">${t("loginButton")}</a></p>
      <p class="muted">${t("loginBack")}</p>`;
    return;
  }
  const profile = (await sb.from("profiles").select("name,phone").eq("id", session.user.id).single()).data || {};
  const subtotal = subtotalOf(lines);
  checkoutInfo = { subtotal, discount: await getDiscount(subtotal) };

  const carriers = Object.entries(SETTINGS.carriers).map(([id, c], i) =>
    `<label class="radio"><input type="radio" name="carrier" value="${id}" ${i === 0 ? "checked" : ""}> ${esc(c.name)} (${B(c.fee)})</label>`).join("");
  const payments = SETTINGS.payments.map((p, i) =>
    `<label class="radio"><input type="radio" name="payment" value="${p.id}" ${i === 0 ? "checked" : ""}> ${esc(paymentLabel(p))}</label>`).join("");

  $("#app").innerHTML = `
    <h1>${t("checkoutTitle")}</h1>
    <div class="three">
      <div>
        <label>${t("recipient")}</label><input id="fName" value="${esc(profile.name || "")}" autocomplete="name"><div class="error" id="errName"></div>
        <label>${t("phone")}</label><input id="fPhone" value="${esc(profile.phone || "")}" inputmode="tel" autocomplete="tel"><div class="error" id="errPhone"></div>
        <label>${t("address")}</label><textarea id="fAddress" rows="3" autocomplete="street-address"></textarea><div class="error" id="errAddress"></div>
        <label>${t("carrier")}</label>${carriers}
        <label>${t("payMethod")}</label>${payments}
      </div>
      <div>
        <div id="summary"></div>
        <p><button class="btn full" data-act="place">${t("placeOrder")}</button></p>
        <p><small>${t("payNote")}</small></p>
      </div>
    </div>`;

  const updateSummary = () => {
    const m = calcTotals(checkoutInfo.subtotal, checkoutInfo.discount, radioValue("carrier"), radioValue("payment"));
    $("#summary").innerHTML = summaryBox(m);
  };
  document.querySelectorAll("input[type=radio]").forEach(r => (r.onchange = updateSummary));
  updateSummary();
}

async function placeOrder(button) {
  const value = id => $("#" + id).value.trim();
  const phone = value("fPhone").replace(/[-\s]/g, "");
  let valid = true;
  const check = (errorId, isBad, messageKey) => {
    $("#" + errorId).textContent = isBad ? t(messageKey) : "";
    if (isBad) valid = false;
  };
  check("errName", value("fName").length < 2, "errName");
  check("errPhone", !/^0\d{8,9}$/.test(phone), "errPhone");     // ต้องตรงกับกฎใน create_order
  check("errAddress", value("fAddress").length < 10, "errAddress");
  if (!valid) return;

  button.disabled = true;
  try {
    const result = ok(await sb.rpc("create_order", {
      p_items: cart.map(c => ({ variant_id: c.v, qty: c.q })),
      p_ship: { name: value("fName"), phone, address: value("fAddress") },
      p_carrier: radioValue("carrier"),
      p_method: radioValue("payment"),
      p_coupon: coupon || null,
    }));
    cart = []; coupon = ""; saveCart(); payQr = "";
    location.hash = "pay-" + result.id;              // ไปหน้าชำระเงินของออเดอร์นี้
  } catch (e) {
    toast(e.message);
    button.disabled = false;
  }
}

// =====================================================
// หน้า 5: ชำระเงิน / สถานะการชำระเงิน (ผ่าน Omise ผ่าน Edge Function create-charge)
// =====================================================
const ONLINE_METHODS = ["promptpay", "mobile_banking", "card"];       // ช่องทางที่ผ่าน Omise
const paymentsConnected = typeof OMISE_PUBLIC_KEY !== "undefined" && OMISE_PUBLIC_KEY !== "";

const fetchOrder = async orderId =>
  ok(await sb.from("orders").select("id,total,status,payments(method,status)").eq("id", orderId).single());

async function showPay(orderId) {
  const order = await fetchOrder(orderId);
  const method = (order.payments[0] || {}).method;
  $("#app").innerHTML = `
    <h1>${t("payTitle")} #${order.id}</h1>
    <div id="payBody"></div>
    <p><a class="btn" href="account.html">${t("myOrders")}</a> <a class="sm" href="#shop">${t("keepShopping")}</a></p>`;
  renderPayBody(order, method);

  // ระหว่างรอจ่าย เช็กสถานะทุก 5 วินาที (สถานะเปลี่ยนเมื่อ Webhook จาก Omise มาถึง)
  if (order.status === "pending" && ONLINE_METHODS.includes(method) && paymentsConnected) {
    payTimer = setInterval(async () => {
      const latest = await fetchOrder(orderId).catch(() => null);
      if (latest && latest.status !== "pending") { clearInterval(payTimer); renderPayBody(latest, method); }
    }, 5000);
  }
}

function renderPayBody(order, method) {
  let html = `<div class="sum"><p><span>${t("total")}</span><b>${B(order.total)}</b></p></div>`;

  if (order.status === "cancelled") html += `<p>${t("payCancelled")}</p>`;
  else if (order.status !== "pending") html += `<p class="ok">${t("payPaid")}</p>`;
  else if (method === "cod") html += `<p class="ok">${t("payCod")}</p>`;
  else if (method === "bank_transfer") {
    const info = pick(SETTINGS.bankTransfer.th, SETTINGS.bankTransfer.en) || t("payShopWillContact");
    html += `<p>${t("payBankInfo")}</p><p><b>${esc(info)}</b></p>`;
  }
  else if (!paymentsConnected) html += `<p class="ok">${t("payNotConnected")}</p>`;
  else if (method === "promptpay") {
    html += payQr
      ? `<p>${t("payScanQr")}</p><img class="qr" src="${esc(payQr)}" alt="PromptPay QR" width="260" height="260"><p class="muted">${t("payWaiting")}</p>`
      : `<p><button class="btn" data-act="payQr" data-id="${order.id}">${t("payCreateQr")}</button></p>`;
  }
  else if (method === "mobile_banking") {
    html += `<p>${t("payChooseBank")}</p><div class="options">` +
      SETTINGS.mobileBanks.map(b => `<button class="sm" data-act="payBank" data-id="${order.id}" data-v="${b.id}">${esc(b.name)}</button>`).join("") + `</div>`;
  }
  else if (method === "card") html += `<p><button class="btn" data-act="payCard" data-id="${order.id}">${t("payCardBtn")}</button></p>`;

  $("#payBody").innerHTML = html;
}

// เรียก Edge Function สร้างรายการชำระเงิน
async function startCharge(orderId, extra = {}) {
  const { data, error } = await sb.functions.invoke("create-charge", { body: { order_id: orderId, ...extra } });
  if (error) throw new Error(error.message);
  if (data.error) throw new Error(data.error);
  if (data.authorize_uri) location.href = data.authorize_uri;      // ไปยืนยันในแอปธนาคาร / 3-D Secure
  return data;
}

function loadOmiseJs() {                                           // โหลด Omise.js เฉพาะตอนจ่ายด้วยบัตร
  return new Promise((resolve, reject) => {
    if (window.OmiseCard) return resolve();
    const script = document.createElement("script");
    script.src = "https://cdn.omise.co/omise.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("โหลด Omise.js ไม่สำเร็จ"));
    document.head.appendChild(script);
  });
}

// =====================================================
// รายการโปรด (ต้องล็อกอิน เก็บในตาราง wishlist)
// =====================================================
const wishLabel = id => (wishIds.has(id) ? "♥ " + t("inWishlist") : "♡ " + t("addWish"));

async function loadWishlist() {
  const { data: { session } } = await sb.auth.getSession();
  userId = session ? session.user.id : null;
  wishIds = new Set();
  if (userId) ok(await sb.from("wishlist").select("product_id")).forEach(r => wishIds.add(r.product_id));
}

function showWishlist() {
  if (!userId) {
    $("#app").innerHTML = `<h1>${t("wishlist")}</h1><p>${t("wishLoginPage")}</p><p><a class="btn" href="account.html">${t("loginButton")}</a></p>`;
    return;
  }
  const list = products.filter(p => wishIds.has(p.id));
  $("#app").innerHTML = `<h1>${t("wishlist")}</h1>` + (list.length
    ? `<div class="grid">${list.map(shopCard).join("")}</div>`
    : `<p class="muted">${t("wishEmpty")} <a class="sm" href="#shop">${t("browse")}</a></p>`);
}

// อัปเดตหน้าตาปุ่มหัวใจทุกปุ่มบนหน้า โดยไม่ต้องโหลดหน้าใหม่
function refreshWishButtons() {
  document.querySelectorAll("[data-act=wish]").forEach(el => {
    const id = Number(el.dataset.id), on = wishIds.has(id);
    if (el.classList.contains("heart")) {
      el.classList.toggle("on", on);
      el.textContent = on ? "♥" : "♡";
      el.setAttribute("aria-pressed", on);
    } else {
      el.textContent = wishLabel(id);
    }
  });
}

// =====================================================
// ปุ่มต่างๆ (data-act="ชื่อ" → ฟังก์ชันที่ชื่อเดียวกันด้านล่าง)
// =====================================================
const actions = {
  lang() { lang = lang === "th" ? "en" : "th"; route(); },

  // รายการโปรด: กดเพิ่ม/เอาออก (ใส่ user_id ตอนลบด้วย เพื่อไม่ให้กระทบรายการของคนอื่นแม้เป็นแอดมิน)
  async wish(btn) {
    if (!userId) return toast(t("wishLogin"));
    const id = Number(btn.dataset.id);
    if (wishIds.has(id)) {
      ok(await sb.from("wishlist").delete().eq("user_id", userId).eq("product_id", id));
      wishIds.delete(id);
    } else {
      ok(await sb.from("wishlist").insert({ user_id: userId, product_id: id }));
      wishIds.add(id);
    }
    refreshWishButtons();
    renderNav();
    if (location.hash === "#wishlist") route();      // ในหน้ารายการโปรด เอาการ์ดที่ถอดออกไป
  },

  // หน้ารายละเอียด
  color(btn)   { selection.color = btn.dataset.v; selection.size = null; selection.qty = 1; route(); },
  size(btn)    { selection.size = btn.dataset.v; route(); },
  image(btn)   { selection.image = Number(btn.dataset.v); route(); },
  qtyDown()    { selection.qty = Math.max(1, selection.qty - 1); route(); },
  qtyUp()      { selection.qty++; route(); },          // เพดานจำนวนถูกจำกัดใน showProduct
  add() {
    const p = products.find(item => item.id === selection.id);
    const variant = p.variants.find(v => v.color === selection.color && v.size === selection.size);
    if (!variant) return;
    const existing = cart.find(c => c.v === variant.id);
    if (existing) existing.q = Math.min(MAX_PER_ITEM, variant.stock, existing.q + selection.qty);
    else cart.push({ v: variant.id, q: selection.qty });
    saveCart(); renderNav(); toast(t("addedToCart"));
  },

  // ตะกร้า
  async cartQty(btn) {
    const line = (await loadCartLines())[Number(btn.dataset.i)];
    if (!line) return;
    const item = cart.find(c => c.v === line.variant.id);
    item.q = Math.min(MAX_PER_ITEM, line.variant.stock, item.q + Number(btn.dataset.d));
    if (item.q < 1) cart = cart.filter(c => c !== item);
    saveCart(); route();
  },
  async cartRemove(btn) {
    const line = (await loadCartLines())[Number(btn.dataset.i)];
    if (!line) return;
    cart = cart.filter(c => c.v !== line.variant.id);
    saveCart(); route();
  },
  async coupon() {
    coupon = $("#couponInput").value.trim().toUpperCase();
    couponMessage = "";
    if (coupon) {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) { coupon = ""; couponMessage = t("couponLogin"); }   // ฟังก์ชันคูปองใช้ได้เฉพาะคนล็อกอิน
    }
    route();
  },

  place(btn) { placeOrder(btn); },

  // ชำระเงิน
  async payQr(btn) {
    const data = await startCharge(Number(btn.dataset.id));
    payQr = data.qr || "";
    route();
  },
  async payBank(btn) {
    await startCharge(Number(btn.dataset.id), { bank: btn.dataset.v });
  },
  async payCard(btn) {
    const orderId = Number(btn.dataset.id);
    const order = await fetchOrder(orderId);
    await loadOmiseJs();
    OmiseCard.configure({ publicKey: OMISE_PUBLIC_KEY });
    OmiseCard.open({                                               // ฟอร์มกรอกบัตรของ Omise (ข้อมูลบัตรไม่ผ่านเซิร์ฟเวอร์เรา)
      amount: order.total * 100, currency: "THB", defaultPaymentMethod: "credit_card",
      onCreateTokenSuccess: async token => {
        try { await startCharge(orderId, { token }); route(); } catch (e) { toast(e.message); }
      },
    });
  },
};

document.addEventListener("click", async e => {
  const button = e.target.closest("[data-act]");
  if (!button || !actions[button.dataset.act]) return;
  try { await actions[button.dataset.act](button); } catch (err) { toast(err.message); }
});
document.addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target;
  if (form.id !== "reviewForm") return;
  const productId = Number(form.dataset.product);
  try {
    ok(await sb.rpc("add_review", {
      p_product: productId, p_rating: Number(form.elements.rating.value), p_body: form.elements.body.value,
    }));
    toast(t("reviewSaved"));
    await loadProductReviews(productId);
  } catch (err) {
    toast(err.message);
  }
});
addEventListener("hashchange", route);
route();
