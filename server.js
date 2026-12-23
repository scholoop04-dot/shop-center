require("dotenv").config();
const express=require("express"),{Pool}=require("pg"),bcrypt=require("bcryptjs"),jwt=require("jsonwebtoken"),
 helmet=require("helmet"),rate=require("express-rate-limit"),cookie=require("cookie-parser");
const pool=new Pool({connectionString:process.env.DATABASE_URL}),SECRET=process.env.JWT_SECRET||"";
if(SECRET.length<32)throw new Error("ตั้ง JWT_SECRET ใน .env (ยาว 32 ตัวอักษรขึ้นไป)");
// ===== ตั้งค่า (ต้องตรงกับหน้าร้านเฟส 2) =====
const CARRIERS={flash:40,kerry:50,post:35},FREE_SHIP=2000,COD_FEE=30;
const METHODS=["promptpay","mobile_banking","bank_transfer","card","cod"];
const STATUS=["pending","paid","packed","shipped","done","cancelled"];
// ===== ตัวช่วย =====
const q=(s,p)=>pool.query(s,p).then(r=>r.rows);
const bad=(m,s=400)=>Object.assign(new Error(m),{status:s});
const h=f=>(req,res)=>f(req,res).catch(e=>{console.error(e);res.status(e.status||500).json({error:e.status?e.message:"server error"})});
const pub=u=>({id:u.id,email:u.email,name:u.name,phone:u.phone,role:u.role});
const setC=(res,u)=>res.cookie("t",jwt.sign({id:u.id,role:u.role},SECRET,{expiresIn:"7d"}),
 {httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV==="production",maxAge:6048e5});
const auth=(req,res,next)=>{try{req.u=jwt.verify(req.cookies.t,SECRET);next()}catch{res.status(401).json({error:"กรุณาเข้าสู่ระบบ"})}};
const adm=(req,res,next)=>req.u.role==="admin"?next():res.status(403).json({error:"ไม่มีสิทธิ์"});
const A=[auth,adm],num=v=>Number.isInteger(+v)&&+v>=0?+v:null;

const app=express();
app.use(helmet(),express.json({limit:"100kb"}),cookie());
// กัน CSRF: cookie SameSite=Strict + ต้องมี header นี้ (ฟอร์ม/เว็บอื่นส่งมาไม่ได้)
app.use("/api",(req,res,next)=>req.method==="GET"||req.get("x-requested-with")==="velora"?next():res.status(403).json({error:"csrf"}));
app.use(express.static("public"));

// ===== สมาชิก =====
app.post("/api/register",h(async(req,res)=>{
 const{email,password,name="",phone=""}=req.body;
 if(!/^\S+@\S+\.\S+$/.test(email||"")||String(password||"").length<8)throw bad("อีเมลไม่ถูกต้อง หรือรหัสผ่านสั้นกว่า 8 ตัวอักษร");
 try{const[u]=await q("insert into users(email,password_hash,name,phone) values($1,$2,$3,$4) returning *",
   [email.toLowerCase(),await bcrypt.hash(password,12),String(name).slice(0,100),String(phone).slice(0,20)]);
  setC(res,u);res.json(pub(u))}catch(e){throw e.code==="23505"?bad("อีเมลนี้ถูกใช้แล้ว",409):e}}));
app.post("/api/login",rate({windowMs:15*60e3,max:10}),h(async(req,res)=>{
 const[u]=await q("select * from users where email=$1",[String(req.body.email||"").toLowerCase()]);
 if(!u||!await bcrypt.compare(String(req.body.password||""),u.password_hash))throw bad("อีเมลหรือรหัสผ่านไม่ถูกต้อง",401);
 setC(res,u);res.json(pub(u))}));
app.post("/api/logout",(req,res)=>res.clearCookie("t").json({ok:1}));
app.get("/api/me",auth,h(async(req,res)=>{const[u]=await q("select * from users where id=$1",[req.u.id]);if(!u)throw bad("ไม่พบบัญชี",401);res.json(pub(u))}));
app.put("/api/me",auth,h(async(req,res)=>{
 const[u]=await q("update users set name=$1,phone=$2 where id=$3 returning *",[String(req.body.name||"").slice(0,100),String(req.body.phone||"").slice(0,20),req.u.id]);res.json(pub(u))}));

// ===== คำสั่งซื้อของฉัน =====
app.get("/api/orders",auth,h(async(req,res)=>res.json(await q(
 `select o.*,(select json_agg(json_build_object('name',p.name_th,'color',v.color,'size',v.size,'qty',i.qty,'price',i.unit_price))
  from order_items i join variants v on v.id=i.variant_id join products p on p.id=v.product_id where i.order_id=o.id) items
  from orders o where o.user_id=$1 order by o.id desc`,[req.u.id]))));
// ราคา/ส่วนลด/ค่าส่ง คำนวณฝั่งเซิร์ฟเวอร์ทั้งหมด ไม่เชื่อค่าจากเบราว์เซอร์
app.post("/api/orders",auth,h(async(req,res)=>{
 const{items,ship={},carrier,method,coupon}=req.body;
 if(!Array.isArray(items)||!items.length||items.length>50)throw bad("ตะกร้าว่าง");
 if(!(carrier in CARRIERS)||!METHODS.includes(method))throw bad("ขนส่งหรือวิธีชำระเงินไม่ถูกต้อง");
 if(!ship.name||!/^0\d{8,9}$/.test(String(ship.phone))||!ship.address)throw bad("ข้อมูลผู้รับไม่ครบ");
 const c=await pool.connect();
 try{await c.query("begin");let sub=0;const lines=[];
  for(const it of items){const n=Math.floor(+it.qty);if(!(n>=1&&n<=10))throw bad("จำนวนไม่ถูกต้อง");
   const{rows:[v]}=await c.query(`update variants v set stock=stock-$1 from products p where v.id=$2 and p.id=v.product_id and p.is_active and v.stock>=$1
    returning v.id,coalesce(p.sale_price,p.price) price`,[n,it.variant_id]);
   if(!v)throw bad("สินค้าหมดหรือไม่พบสินค้า");lines.push([v.id,n,v.price]);sub+=v.price*n}
  let disc=0,cid=null;
  if(coupon){const{rows:[k]}=await c.query(`select * from coupons where code=$1 and (expires_at is null or expires_at>now())
    and (max_uses is null or used<max_uses) and $2>=min_total`,[String(coupon).toUpperCase(),sub]);
   if(!k)throw bad("คูปองใช้ไม่ได้");cid=k.id;
   disc=Math.min(sub,(k.amount_off||0)+Math.floor(sub*(k.percent_off||0)/100));
   await c.query("update coupons set used=used+1 where id=$1",[k.id])}
  const fee=(sub>=FREE_SHIP?0:CARRIERS[carrier])+(method==="cod"?COD_FEE:0),total=sub-disc+fee;
  const{rows:[o]}=await c.query(`insert into orders(user_id,subtotal,shipping_fee,discount,total,coupon_id,carrier,ship_name,ship_phone,ship_address)
   values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,[req.u.id,sub,fee,disc,total,cid,carrier,String(ship.name).slice(0,100),String(ship.phone),String(ship.address).slice(0,500)]);
  for(const[vid,n,pr] of lines)await c.query("insert into order_items(order_id,variant_id,qty,unit_price) values($1,$2,$3,$4)",[o.id,vid,n,pr]);
  await c.query("insert into payments(order_id,method,amount) values($1,$2,$3)",[o.id,method,total]);  // status=pending จนกว่าจะยืนยัน
  await c.query("commit");res.json({id:o.id,total});
 }catch(e){await c.query("rollback");throw e}finally{c.release()}}));

// ===== สาธารณะ =====
app.get("/api/categories",h(async(req,res)=>res.json(await q("select * from categories order by id"))));

// ===== แอดมิน =====
app.get("/api/admin/products",A,h(async(req,res)=>res.json(await q(
 `select p.*,coalesce((select json_agg(json_build_object('id',v.id,'color',v.color,'size',v.size,'stock',v.stock) order by v.id) from variants v where v.product_id=p.id),'[]') variants,
  (select url from product_images where product_id=p.id order by sort limit 1) image from products p order by p.id desc`))));
app.post("/api/admin/products",A,h(async(req,res)=>{
 const b=req.body,price=num(b.price),sale=b.sale_price===""||b.sale_price==null?null:num(b.sale_price);
 if(!b.name_th||price===null||sale===undefined||!Array.isArray(b.variants)||!b.variants.length)throw bad("ข้อมูลสินค้าไม่ครบ");
 const[p]=await q("insert into products(category_id,name_th,name_en,desc_th,desc_en,price,sale_price) values($1,$2,$3,$4,$5,$6,$7) returning id",
  [b.category_id||null,b.name_th,b.name_en||"",b.desc_th||"",b.desc_en||"",price,sale]);
 if(b.image_url)await q("insert into product_images(product_id,url) values($1,$2)",[p.id,b.image_url]);  // อัปโหลดไฟล์จริงเพิ่มในเฟส 4
 for(const v of b.variants)await q("insert into variants(product_id,color,size,stock) values($1,$2,$3,$4) on conflict do nothing",[p.id,v.color,v.size,num(v.stock)||0]);
 res.json({id:p.id})}));
app.put("/api/admin/products/:id",A,h(async(req,res)=>{const b=req.body;
 await q("update products set name_th=$1,name_en=$2,price=$3,sale_price=$4,is_active=$5 where id=$6",[b.name_th,b.name_en||"",num(b.price),b.sale_price==null?null:num(b.sale_price),!!b.is_active,req.params.id]);res.json({ok:1})}));
app.patch("/api/admin/variants/:id",A,h(async(req,res)=>{const s=num(req.body.stock);if(s===null)throw bad("สต็อกไม่ถูกต้อง");
 await q("update variants set stock=$1 where id=$2",[s,req.params.id]);res.json({ok:1})}));
app.post("/api/admin/categories",A,h(async(req,res)=>{await q("insert into categories(slug,name_th,name_en) values($1,$2,$3)",[req.body.slug,req.body.name_th,req.body.name_en||""]);res.json({ok:1})}));
app.get("/api/admin/orders",A,h(async(req,res)=>res.json(await q(
 `select o.*,u.email,p.method,p.status pay_status from orders o left join users u on u.id=o.user_id left join payments p on p.order_id=o.id order by o.id desc limit 200`))));
app.patch("/api/admin/orders/:id",A,h(async(req,res)=>{const{status,tracking_no}=req.body,id=req.params.id;
 if(!STATUS.includes(status))throw bad("สถานะไม่ถูกต้อง");
 const[old]=await q("select status from orders where id=$1",[id]);if(!old)throw bad("ไม่พบออเดอร์",404);
 await q("update orders set status=$1,tracking_no=$2 where id=$3",[status,String(tracking_no||"").slice(0,50)||null,id]);
 if(status==="paid")await q("update payments set status='paid',paid_at=now() where order_id=$1",[id]);   // ใช้ยืนยันโอนเงินด้วยมือ; บัตร/PromptPay จะยืนยันจาก Webhook (เฟส 4)
 if(status==="cancelled"&&old.status!=="cancelled")await q("update variants v set stock=stock+i.qty from order_items i where i.order_id=$1 and i.variant_id=v.id",[id]);
 res.json({ok:1})}));
app.get("/api/admin/members",A,h(async(req,res)=>res.json(await q(
 "select id,email,name,phone,role,created_at,(select count(*) from orders where user_id=users.id)::int orders from users order by id desc limit 500"))));
app.get("/api/admin/coupons",A,h(async(req,res)=>res.json(await q("select * from coupons order by id desc"))));
app.post("/api/admin/coupons",A,h(async(req,res)=>{const b=req.body;
 if(!/^[A-Z0-9]{3,20}$/.test(b.code||"")||(!num(b.percent_off)&&!num(b.amount_off)))throw bad("โค้ด A-Z/0-9 และต้องมีส่วนลด");
 await q("insert into coupons(code,percent_off,amount_off,min_total,max_uses,expires_at) values($1,$2,$3,$4,$5,$6)",
  [b.code,num(b.percent_off)||null,num(b.amount_off)||null,num(b.min_total)||0,num(b.max_uses)||null,b.expires_at||null]);res.json({ok:1})}));
app.get("/api/admin/report",A,h(async(req,res)=>{
 const[s]=await q(`select count(*) filter(where status<>'cancelled')::int orders,coalesce(sum(total) filter(where status in('paid','packed','shipped','done')),0)::int revenue from orders`);
 const top=await q(`select p.name_th,sum(i.qty)::int qty from order_items i join variants v on v.id=i.variant_id join products p on p.id=v.product_id
  join orders o on o.id=i.order_id where o.status in('paid','packed','shipped','done') group by p.id order by qty desc limit 5`);
 res.json({...s,top})}));

app.listen(process.env.PORT||3000,()=>console.log("VELORA http://localhost:"+(process.env.PORT||3000)));
