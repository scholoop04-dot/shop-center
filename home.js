// ===== home.js : หน้าแรก =====
// แก้ข้อความ → texts.js | แก้ค่าร้าน/โปรโมชั่น/ติดต่อ → settings.js | ไฟล์นี้คือตรรกะการแสดงผล

const supabaseReady = !SUPABASE_URL.includes("YOUR-PROJECT");
let categories = [];          // หมวดหมู่ทั้งหมด
let bestSellers = [];         // สินค้าขายดี
let newArrivals = [];         // สินค้าใหม่
let reviews = [];             // รีวิวล่าสุด
let selectedCategory = null;  // หมวดที่กดกรอง (null = ทั้งหมด)

// ---------- สร้าง HTML ----------
function productCard(p) {
  const image = (p.product_images || []).slice().sort((a, b) => a.sort - b.sort)[0];
  const variants = p.variants || [];
  const soldOut = variants.length > 0 && variants.every(v => v.stock <= 0);

  const photo = image
    ? `<img src="${esc(image.url)}" alt="${esc(pick(p.name_th, p.name_en))}" width="600" height="800" loading="lazy">`
    : `<div class="noimg">${t("noImage")}</div>`;

  let tag = "";
  if (soldOut) tag = `<span class="tag">${t("soldOut")}</span>`;
  else if (hasDiscount(p)) tag = `<span class="tag">-${Math.round(100 - p.sale_price / p.price * 100)}%</span>`;

  const oldPrice = hasDiscount(p) ? `<s>${B(p.price)}</s>` : "";

  return `
    <article class="p">
      <a href="shop.html#product-${p.id}">
        <div class="img">${photo}${tag}</div>
        <h3>${esc(pick(p.name_th, p.name_en))}</h3>
      </a>
      <div class="price">${B(unitPrice(p))}${oldPrice}</div>
    </article>`;
}

function fillProducts(selector, products, emptyKey) {
  if (selectedCategory) products = products.filter(p => p.category_id === selectedCategory);
  $(selector).innerHTML = products.length
    ? products.map(productCard).join("")
    : `<p class="muted">${t(emptyKey)}</p>`;
}

function renderCategories() {
  if (!categories.length) {
    $("#catList").innerHTML = `<p class="muted">${t("noCategory")}</p>`;
    $("#catNote").textContent = "";
    return;
  }
  const colors = SETTINGS.categoryColors;
  $("#catList").innerHTML = categories.map((c, i) => {
    const [top, bottom] = colors[i % colors.length];
    const on = c.id === selectedCategory ? "on" : "";
    return `<button class="cat ${on}" data-cat="${c.id}" style="--c1:${top};--c2:${bottom}">${esc(pick(c.name_th, c.name_en))}</button>`;
  }).join("");

  const current = categories.find(c => c.id === selectedCategory);
  $("#catNote").textContent = current ? t("showingCat", { name: pick(current.name_th, current.name_en) }) : "";
}

function renderReviews() {
  $("#reviewList").innerHTML = reviews.length
    ? reviews.map(r => `<blockquote>${"★".repeat(r.rating)} ${esc(r.body)}</blockquote>`).join("")
    : `<p class="muted">${t("noReview")}</p>`;
}

function renderContact() {
  const { email, phone } = SETTINGS.contact;
  $("#contact").innerHTML = [email, phone].filter(Boolean).map(esc).join("<br>");
}

function render() {
  document.documentElement.lang = lang;
  $("#lang").textContent = lang === "th" ? "EN" : "TH";
  document.querySelectorAll("[data-t]").forEach(el => (el.textContent = t(el.dataset.t)));
  $("#promoText").textContent = pick(SETTINGS.promo.th, SETTINGS.promo.en);
  renderCategories();
  fillProducts("#bestList", bestSellers, "noBest");
  fillProducts("#newList", newArrivals, "noNew");
  renderReviews();
  renderContact();
}

// ---------- โหลดข้อมูลจาก Supabase ----------
function showStatus(message) {
  $("#status").hidden = false;
  $("#status").textContent = message;
}

async function loadData() {
  if (!supabaseReady) return showStatus(t("setupNeeded"));
  const columns = "*,product_images(url,sort),variants(stock)";
  const count = SETTINGS.homeProductCount;
  try {
    categories = ok(await sb.from("categories").select("*").order("id"));
    newArrivals = ok(await sb.from("products").select(columns).order("id", { ascending: false }).limit(count));

    // สินค้าขายดี: ฟังก์ชัน best_sellers คืนรายชื่อเรียงตามยอดขาย แล้วค่อยดึงรายละเอียด
    const ids = ok(await sb.rpc("best_sellers", { lim: count })).map(p => p.id);
    if (ids.length) {
      const rows = ok(await sb.from("products").select(columns).in("id", ids));
      bestSellers = ids.map(id => rows.find(p => p.id === id)).filter(Boolean);
    }
    reviews = ok(await sb.from("reviews").select("rating,body").order("id", { ascending: false }).limit(3));
    render();
  } catch (e) {
    showStatus(t("loadError") + e.message);
  }
}

// ---------- เหตุการณ์ ----------
document.addEventListener("click", e => {
  const button = e.target.closest("button");
  if (!button) return;
  if (button.id === "lang") {                       // สลับภาษา
    lang = lang === "th" ? "en" : "th";
    render();
  }
  if (button.dataset.cat) {                         // กดหมวด = กรองสินค้า กดซ้ำ = ยกเลิก
    const id = Number(button.dataset.cat);
    selectedCategory = selectedCategory === id ? null : id;
    render();
  }
});

render();
loadData();
