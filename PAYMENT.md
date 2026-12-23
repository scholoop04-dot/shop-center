# เฟส 4: เปิดระบบชำระเงินจริงด้วย Omise

ระบบนี้ **ยังไม่รับเงินจริง** จนกว่าจะทำตามขั้นตอนด้านล่างครบ (ถ้าไม่ใส่ `OMISE_PUBLIC_KEY` หน้าเว็บจะบอกลูกค้าว่าระบบชำระเงินออนไลน์ยังไม่เปิด)

## ช่องทางที่รองรับ
- ผ่าน Omise: PromptPay QR, Mobile Banking (SCB/KBank/Krungsri/BBL/KTB), บัตรเครดิต/เดบิต (ฟอร์มกรอกบัตรของ Omise)
- ไม่ผ่าน Omise: โอนผ่านธนาคาร (แอดมินกด "ชำระแล้ว" หลังตรวจยอด), เก็บเงินปลายทาง

## ขั้นตอน
1. สมัคร Omise (omise.co/th) ใช้โหมด **test** ก่อน แล้วขอเปิด PromptPay / Mobile Banking ในบัญชี (บางช่องทางต้องรออนุมัติ)
2. รัน `patch-phase4.sql` ใน Supabase SQL Editor
3. ติดตั้ง Supabase CLI แล้วล็อกอินและเชื่อมโปรเจกต์: `supabase login` และ `supabase link --project-ref รหัสโปรเจกต์`
4. ตั้ง secrets (ห้ามใส่ในหน้าเว็บ):
   `supabase secrets set OMISE_SECRET_KEY=skey_test_xxx SITE_URL=https://โดเมนของคุณ`
   (ตอนทดสอบในเครื่อง SITE_URL = http://localhost:3000)
5. Deploy:
   `supabase functions deploy create-charge`
   `supabase functions deploy omise-webhook --no-verify-jwt`
6. ใน Omise Dashboard > Webhooks ใส่ URL: `https://รหัสโปรเจกต์.supabase.co/functions/v1/omise-webhook`
7. ใส่ Public key (pkey_test_...) ใน `public/config.js` ที่ `OMISE_PUBLIC_KEY`
8. ทดสอบในโหมด test ให้ครบทุกช่องทาง (บัตรทดสอบของ Omise: 4242 4242 4242 4242) ตรวจว่าสถานะออเดอร์เปลี่ยนเป็น "ชำระแล้ว" เอง
9. พร้อมขึ้นจริง: เปลี่ยนเป็น live keys (skey_ / pkey_) แล้วทำข้อ 4 และ 7 ใหม่

## ความปลอดภัย
- ยอดเงินอ่านจากฐานข้อมูลเสมอ ไม่รับจากเบราว์เซอร์; secret key อยู่ที่ Edge Function เท่านั้น
- สถานะ "ชำระแล้ว" เปลี่ยนได้จากฟังก์ชัน `confirm_payment` ที่เรียกด้วย service role เท่านั้น และ Webhook ถาม Omise ซ้ำเองก่อนยืนยัน (ไม่เชื่อข้อมูลที่ส่งมา)
- ข้อมูลบัตรกรอกในฟอร์มของ Omise ไม่ผ่านเว็บ/เซิร์ฟเวอร์ของเรา

## ข้อควรระวัง
- ถ้าลูกค้าจ่ายหลังแอดมินยกเลิกออเดอร์ ระบบจะบันทึกว่าจ่ายแล้วแต่ไม่เปลี่ยนสถานะออเดอร์ (แอดมินเห็นในหน้า "คำสั่งซื้อ" และต้องคืนเงินเอง)
- กด "สร้าง QR" ซ้ำจะสร้าง charge ใหม่ อย่าสแกนจ่ายทั้งสองใบ
- ยังไม่ได้ทดสอบกับบัญชี Omise จริง ควรทดสอบโหมด test ให้ครบก่อนเปิดจริง
