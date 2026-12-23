// ===== texts.js : ข้อความทั้งเว็บ แก้คำได้ที่นี่ รูปแบบ  ชื่อ: ["ไทย", "English"] =====
// ใช้ {ชื่อ} แทนค่าที่ใส่ภายหลัง  \n = ขึ้นบรรทัดใหม่

const TEXT = {
  // --- เมนู / ทั่วไป ---
  navShop:      ["ร้านค้า", "Shop"],
  navCat:       ["หมวดหมู่", "Categories"],
  navBest:      ["สินค้าขายดี", "Bestsellers"],
  navNew:       ["สินค้าใหม่", "New arrivals"],
  navPromo:     ["โปรโมชั่นประจำเดือน", "This month's offer"],
  account:      ["บัญชี", "Account"],
  cart:         ["ตะกร้า", "Cart"],
  back:         ["กลับ", "Back"],
  soldOut:      ["สินค้าหมด", "Sold out"],
  noImage:      ["ยังไม่มีรูปสินค้า", "No image yet"],
  setupNeeded:  ["ยังไม่ได้เชื่อมต่อ Supabase: ใส่ URL และ anon key ใน config.js", "Supabase is not connected: set the URL and anon key in config.js"],
  loadError:    ["โหลดข้อมูลไม่สำเร็จ: ", "Could not load data: "],

  // --- หน้าแรก ---
  heroTitle:    ["เรียบง่าย\nแต่มีเสน่ห์", "Simple.\nQuietly striking."],
  heroSub:      ["เสื้อผ้าคัดเนื้อผ้าดี ตัดเย็บเรียบหรู สำหรับทุกวันของผู้หญิงและผู้ชาย", "Well-chosen fabrics and clean tailoring for everyday wear, for women and men."],
  shopNow:      ["Shop Now", "Shop Now"],
  reviewsTitle: ["รีวิวจากลูกค้า", "What customers say"],
  footAbout:    ["VELORA แฟชั่นมินิมอลสำหรับทุกวัน", "VELORA: minimal fashion for every day."],
  noCategory:   ["ยังไม่มีหมวดหมู่", "No categories yet"],
  noBest:       ["ยังไม่มีข้อมูลยอดขาย สินค้าขายดีจะแสดงเมื่อมีคำสั่งซื้อที่ชำระแล้ว", "No sales data yet. Bestsellers appear once paid orders exist."],
  noNew:        ["ยังไม่มีสินค้า เพิ่มสินค้าได้ที่หลังบ้าน", "No products yet. Add some in the admin."],
  noReview:     ["ยังไม่มีรีวิว", "No reviews yet"],
  showingCat:   ["กำลังแสดงหมวด: {name} (กดอีกครั้งเพื่อดูทั้งหมด)", "Showing category: {name} (tap again to show all)"],

  // --- หน้าร้าน: รายการสินค้า ---
  allProducts:  ["สินค้าทั้งหมด", "All products"],
  search:       ["ค้นหาสินค้า", "Search products"],
  allCats:      ["ทุกหมวด", "All categories"],
  anyPrice:     ["ทุกราคา", "Any price"],
  priceLow:     ["ต่ำกว่า 1,000", "Under 1,000"],
  priceMid:     ["1,000–2,000", "1,000–2,000"],
  priceHigh:    ["มากกว่า 2,000", "Over 2,000"],
  sortNew:      ["ใหม่ล่าสุด", "Newest"],
  sortBest:     ["ขายดี", "Bestselling"],
  sortAsc:      ["ราคาต่ำ-สูง", "Price: low to high"],
  sortDesc:     ["ราคาสูง-ต่ำ", "Price: high to low"],
  noResults:    ["ไม่พบสินค้า ลองเปลี่ยนคำค้นหรือตัวกรอง", "No products found. Try another search or filter."],
  noProducts:   ["ยังไม่มีสินค้า", "No products yet"],

  // --- หน้ารายละเอียดสินค้า ---
  notFound:     ["ไม่พบสินค้า", "Product not found"],
  color:        ["สี", "Color"],
  size:         ["ไซซ์", "Size"],
  quantity:     ["จำนวน", "Quantity"],
  addToCart:    ["เพิ่มลงตะกร้า", "Add to cart"],
  addedToCart:  ["เพิ่มลงตะกร้าแล้ว", "Added to cart"],
  productReviews: ["รีวิวสินค้า", "Reviews"],

  // --- ตะกร้า ---
  cartTitle:    ["ตะกร้าสินค้า", "Your cart"],
  cartEmpty:    ["ตะกร้ายังว่าง", "Your cart is empty."],
  browse:       ["เลือกสินค้า", "Browse products"],
  remove:       ["ลบ", "Remove"],
  coupon:       ["คูปองส่วนลด", "Coupon"],
  apply:        ["ใช้", "Apply"],
  couponLogin:  ["เข้าสู่ระบบเพื่อใช้คูปอง", "Log in to use a coupon"],
  summary:      ["สรุปยอด", "Summary"],
  subtotal:     ["สินค้า", "Subtotal"],
  discount:     ["ส่วนลด", "Discount"],
  shipping:     ["ค่าจัดส่ง", "Shipping"],
  free:         ["ฟรี", "Free"],
  codFeeLabel:  ["ค่าเก็บปลายทาง", "COD fee"],
  total:        ["รวม", "Total"],
  shipAtCheckout: ["เลือกขนส่งที่หน้าชำระเงิน", "Chosen at checkout"],
  freeShipNote: ["จัดส่งฟรีเมื่อซื้อครบ {amount}", "Free shipping over {amount}"],
  toCheckout:   ["ดำเนินการชำระเงิน", "Checkout"],
  cartAdjusted: ["ปรับตะกร้าตามสต็อกล่าสุดแล้ว", "Cart updated to match current stock"],

  // --- ชำระเงิน ---
  checkoutTitle: ["ชำระเงิน", "Checkout"],
  loginRequired: ["ต้องเข้าสู่ระบบก่อนสั่งซื้อ", "Please log in before ordering."],
  loginButton:  ["เข้าสู่ระบบ / สมัครสมาชิก", "Log in / Sign up"],
  loginBack:    ["หลังเข้าสู่ระบบ กดย้อนกลับมาที่หน้านี้ (ตะกร้าจะยังอยู่)", "After logging in, come back to this page (your cart is kept)."],
  recipient:    ["ชื่อผู้รับ", "Recipient name"],
  phone:        ["เบอร์โทรศัพท์", "Phone"],
  address:      ["ที่อยู่จัดส่ง", "Shipping address"],
  carrier:      ["บริษัทขนส่ง", "Carrier"],
  payMethod:    ["ช่องทางชำระเงิน", "Payment method"],
  placeOrder:   ["ยืนยันคำสั่งซื้อ", "Place order"],
  payNote:      ["ตอนนี้ระบบชำระเงินออนไลน์ยังไม่เปิด ออเดอร์จะถูกบันทึกเป็น “รอชำระเงิน”", "Online payment is not enabled yet. Your order is saved as “awaiting payment”."],
  errName:      ["กรอกชื่อผู้รับ", "Enter the recipient name"],
  errPhone:     ["กรอกเบอร์โทร 9–10 หลัก เช่น 0812345678", "Enter a 9–10 digit phone, e.g. 0812345678"],
  errAddress:   ["กรอกที่อยู่ให้ครบ", "Enter the full address"],

  // --- สั่งซื้อสำเร็จ ---
  orderSaved:   ["บันทึกคำสั่งซื้อแล้ว", "Order saved"],
  orderNo:      ["เลขที่ออเดอร์", "Order no."],
  payChosen:    ["ช่องทางที่เลือก", "Payment method"],
  doneStatus:   ["สถานะ: รอชำระเงิน ระบบชำระเงินออนไลน์ยังไม่เปิด ร้านจะติดต่อกลับเพื่อแจ้งวิธีชำระ ติดตามสถานะได้ที่บัญชีของคุณ", "Status: awaiting payment. Online payment is not enabled yet; the shop will contact you with payment details. Track it in your account."],
  myOrders:     ["ดูคำสั่งซื้อของฉัน", "My orders"],
  keepShopping: ["เลือกสินค้าต่อ", "Continue shopping"],

  // --- หน้าชำระเงิน (หลังสร้างออเดอร์) ---
  payTitle:     ["ชำระเงิน ออเดอร์", "Pay for order"],
  payPaid:      ["ชำระเงินสำเร็จแล้ว ขอบคุณที่สั่งซื้อ ร้านกำลังเตรียมจัดส่ง", "Payment received. Thank you! The shop is preparing your order."],
  payCancelled: ["ออเดอร์นี้ถูกยกเลิกแล้ว", "This order was cancelled."],
  payCod:       ["เก็บเงินปลายทาง ชำระเงินสดกับพนักงานขนส่งตอนรับสินค้า", "Cash on delivery: pay the courier when you receive the order."],
  payBankInfo:  ["โอนเงินตามยอดด้านบนมาที่บัญชีร้าน แล้วรอร้านตรวจสอบยอด (สถานะจะเปลี่ยนเป็น “ชำระแล้ว”)", "Transfer the total above to the shop's account, then wait for the shop to verify it (status becomes “Paid”)."],
  payShopWillContact: ["ร้านจะติดต่อกลับเพื่อแจ้งเลขบัญชี", "The shop will contact you with account details."],
  payNotConnected: ["ระบบชำระเงินออนไลน์ยังไม่เปิดใช้งาน ออเดอร์บันทึกแล้วในสถานะ “รอชำระเงิน” ร้านจะติดต่อกลับเพื่อแจ้งวิธีชำระ", "Online payment is not enabled yet. Your order is saved as “awaiting payment”; the shop will contact you."],
  payCreateQr:  ["สร้าง QR PromptPay", "Create PromptPay QR"],
  payScanQr:    ["สแกน QR ด้วยแอปธนาคารเพื่อชำระเงิน", "Scan this QR with your banking app to pay."],
  payWaiting:   ["กำลังรอการชำระเงิน หน้านี้จะอัปเดตเองเมื่อชำระแล้ว", "Waiting for payment. This page updates automatically once paid."],
  payChooseBank: ["เลือกธนาคารเพื่อไปชำระเงินในแอป", "Choose your bank to pay in its app."],
  // --- รายการโปรด / รีวิว ---
  wishlist:     ["รายการโปรด", "Wishlist"],
  addWish:      ["เพิ่มในรายการโปรด", "Add to wishlist"],
  inWishlist:   ["อยู่ในรายการโปรดแล้ว", "In your wishlist"],
  wishLogin:    ["เข้าสู่ระบบเพื่อใช้รายการโปรด", "Log in to use the wishlist"],
  wishLoginPage: ["ต้องเข้าสู่ระบบเพื่อดูรายการโปรด", "Log in to see your wishlist"],
  wishEmpty:    ["ยังไม่มีสินค้าที่ชื่นชอบ", "No favorites yet"],
  reviewLogin:  ["เข้าสู่ระบบเพื่อเขียนรีวิว (เฉพาะผู้ที่สั่งซื้อสินค้านี้แล้ว)", "Log in to write a review (buyers only)"],
  reviewBuyersOnly: ["เขียนรีวิวได้หลังสั่งซื้อสินค้านี้และชำระเงินแล้ว", "You can review this product after buying it and paying."],
  rating:       ["คะแนน", "Rating"],
  yourReview:   ["รีวิวของคุณ", "Your review"],
  sendReview:   ["ส่งรีวิว", "Submit review"],
  reviewReplaces: ["ส่งใหม่จะแทนที่รีวิวเดิมของคุณ", "Submitting again replaces your previous review."],
  reviewSaved:  ["บันทึกรีวิวแล้ว", "Review saved"],
  verified:     ["ผู้ซื้อจริง", "Verified buyer"],

  payCardBtn:   ["กรอกข้อมูลบัตร", "Enter card details"],
};

// ----- ตัวช่วยเรื่องภาษา (ใช้ร่วมกันทั้งเว็บ) -----
let lang = "th";                         // ภาษาปัจจุบัน: "th" หรือ "en"

function t(key, vars = {}) {             // ดึงข้อความตามภาษา  t("cart")  t("freeShipNote", {amount: "2,000"})
  const pair = TEXT[key];
  if (!pair) return key;
  let text = pair[lang === "th" ? 0 : 1];
  for (const name in vars) text = text.replace("{" + name + "}", vars[name]);
  return text;
}

const pick = (th, en) => (lang === "th" ? th : en) || th;   // เลือกชื่อไทย/อังกฤษจากฐานข้อมูล (ถ้าไม่มีอังกฤษใช้ไทย)
const unitPrice = p => p.sale_price ?? p.price;             // ราคาที่ขายจริง (ตรงกับฐานข้อมูล)
const hasDiscount = p => p.sale_price != null && p.sale_price < p.price;
