// ===== settings.js : แก้ค่าของร้านที่ไฟล์นี้ไฟล์เดียว =====
const SETTINGS = {

  // ข้อมูลติดต่อร้าน แสดงที่ Footer (เว้นว่าง = ไม่แสดง)
  contact: { email: "", phone: "" },

  // ข้อความโปรโมชั่นประจำเดือน (หน้าแรก)
  promo: {
    th: "ส่งฟรีเมื่อสั่งซื้อครบ 2,000 บาท",
    en: "Free shipping on orders over 2,000 THB",
  },

  // ค่าจัดส่ง  *** ต้องตรงกับฟังก์ชัน create_order ใน supabase.sql ***
  // (ยอดจริงใช้ค่าจากฐานข้อมูลเสมอ ค่าตรงนี้ใช้แสดงผลก่อนสั่งซื้อ)
  carriers: {
    flash: { name: "Flash Express", fee: 40 },
    kerry: { name: "Kerry Express", fee: 50 },
    post:  { name: "Thailand Post", fee: 35 },
  },
  freeShippingOver: 2000,   // ส่งฟรีเมื่อยอดสินค้าครบเท่านี้
  codFee: 30,               // ค่าบริการเก็บเงินปลายทาง

  // ช่องทางชำระเงิน (id ต้องเป็นหนึ่งใน 5 ค่านี้ตามฐานข้อมูล)
  payments: [
    { id: "promptpay",      th: "PromptPay QR",       en: "PromptPay QR" },
    { id: "mobile_banking", th: "โมบายแบงก์กิ้ง",      en: "Mobile banking" },
    { id: "bank_transfer",  th: "โอนผ่านธนาคาร",       en: "Bank transfer" },
    { id: "card",           th: "บัตรเครดิต/เดบิต",    en: "Credit/debit card" },
    { id: "cod",            th: "เก็บเงินปลายทาง",     en: "Cash on delivery" },
  ],

  // ธนาคารสำหรับ Mobile Banking (id ตามที่ Omise กำหนด: scb, kbank, bay, bbl, ktb)
  mobileBanks: [
    { id: "scb",   name: "SCB" },
    { id: "kbank", name: "KBank" },
    { id: "bay",   name: "Krungsri" },
    { id: "bbl",   name: "Bangkok Bank" },
    { id: "ktb",   name: "Krungthai" },
  ],

  // ข้อมูลบัญชีสำหรับ "โอนผ่านธนาคาร" แสดงในหน้าชำระเงิน (เว้นว่าง = บอกว่าร้านจะติดต่อกลับ)
  // ตัวอย่าง: "ธนาคาร... เลขที่บัญชี ... ชื่อบัญชี ..."
  bankTransfer: { th: "", en: "" },

  sizes: ["S", "M", "L", "XL", "XXL"],

  // สีพื้นการ์ดหมวดหมู่หน้าแรก [สีบน, สีล่าง] วนใช้ตามลำดับ
  categoryColors: [
    ["#cdb89b", "#6b4a32"],
    ["#8a6a4f", "#2c1e14"],
    ["#d9c6a8", "#7d6247"],
    ["#6b5846", "#1c1612"],
  ],

  homeProductCount: 8,      // จำนวนสินค้าขายดี/สินค้าใหม่ที่หน้าแรก
};
