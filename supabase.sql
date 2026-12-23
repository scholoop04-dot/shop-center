-- VELORA บน Supabase: วางทั้งไฟล์ใน SQL Editor แล้วกด Run (รันครั้งเดียวกับโปรเจกต์ใหม่)
create table profiles(id uuid primary key references auth.users on delete cascade, email text, name text, phone text,
  role text not null default 'customer' check(role in('customer','admin')), created_at timestamptz default now());
create table addresses(id serial primary key, user_id uuid references profiles on delete cascade, recipient text, phone text, line1 text, district text, province text, postcode text);
create table categories(id serial primary key, slug text unique not null, name_th text, name_en text);
create table products(id serial primary key, category_id int references categories, name_th text, name_en text, desc_th text, desc_en text,
  price int not null, sale_price int, is_active boolean default true, created_at timestamptz default now());
create table product_images(id serial primary key, product_id int references products on delete cascade, url text not null, sort int default 0);
create table variants(id serial primary key, product_id int references products on delete cascade, color text,
  size text check(size in('S','M','L','XL','XXL')), stock int not null default 0 check(stock>=0), unique(product_id,color,size));
create table coupons(id serial primary key, code text unique not null, percent_off int, amount_off int, min_total int default 0, expires_at timestamptz, max_uses int, used int default 0);
create table orders(id serial primary key, user_id uuid references profiles,
  status text not null default 'pending' check(status in('pending','paid','packed','shipped','done','cancelled')),
  subtotal int, shipping_fee int, discount int, total int, coupon_id int references coupons, carrier text, tracking_no text,
  ship_name text, ship_phone text, ship_address text, created_at timestamptz default now());
create table order_items(id serial primary key, order_id int references orders on delete cascade, variant_id int references variants, qty int not null, unit_price int not null);
create table payments(id serial primary key, order_id int references orders on delete cascade,
  method text check(method in('promptpay','mobile_banking','bank_transfer','card','cod')), provider_ref text, status text default 'pending', amount int, paid_at timestamptz);
create table reviews(id serial primary key, product_id int references products, user_id uuid references profiles, rating int check(rating between 1 and 5), body text, created_at timestamptz default now());
create table wishlist(user_id uuid references profiles on delete cascade, product_id int references products on delete cascade, primary key(user_id,product_id));

insert into categories(slug,name_th,name_en) values('tops','เสื้อ','Tops'),('bottoms','กางเกง/กระโปรง','Bottoms'),('dresses','เดรส','Dresses'),('outer','เสื้อคลุม','Outerwear');

-- สมัครสมาชิกแล้วสร้างโปรไฟล์อัตโนมัติ
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,email,name,phone) values(new.id,new.email,left(coalesce(new.raw_user_meta_data->>'name',''),100),left(coalesce(new.raw_user_meta_data->>'phone',''),20)); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function handle_new_user();

create function is_admin() returns boolean language sql security definer stable set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and role='admin') $$;

-- ===== RLS: ใครอ่าน/เขียนอะไรได้ =====
do $$ declare t text; begin
 foreach t in array array['categories','products','product_images','variants','coupons','orders','order_items','payments','profiles','reviews','addresses','wishlist'] loop
  execute format('alter table %I enable row level security',t);
  execute format('create policy "admin all" on %I for all using(is_admin()) with check(is_admin())',t);
 end loop; end $$;
create policy pub on categories for select using(true);
create policy pub on products for select using(is_active);
create policy pub on product_images for select using(true);
create policy pub on variants for select using(true);
create policy pub on reviews for select using(true);
create policy own on profiles for select using(id=auth.uid());
create policy own on orders for select using(user_id=auth.uid());
create policy own on order_items for select using(exists(select 1 from orders o where o.id=order_id and o.user_id=auth.uid()));
create policy own on payments for select using(exists(select 1 from orders o where o.id=order_id and o.user_id=auth.uid()));
create policy own on addresses for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own on wishlist for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own on reviews for insert with check(user_id=auth.uid());
create policy own_update on profiles for update using(id=auth.uid());
revoke update on profiles from authenticated;            -- สมาชิกแก้ role ตัวเองไม่ได้
grant update(name,phone) on profiles to authenticated;

-- ===== สร้างออเดอร์: คำนวณราคา/ส่วนลด/ค่าส่ง/ตัดสต็อกในฐานข้อมูลทั้งหมด =====
-- ค่าส่ง: flash 40, kerry 50, post 35 | ส่งฟรีเมื่อครบ 2,000 | COD +30 (แก้ตัวเลขได้ในฟังก์ชันนี้)
create function create_order(p_items jsonb,p_ship jsonb,p_carrier text,p_method text,p_coupon text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid:=auth.uid(); it jsonb; v record; n int; sub int:=0; disc int:=0; fee int; k coupons; oid int; cid int;
begin
 if uid is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 50 then raise exception 'ตะกร้าว่าง'; end if;
 if p_carrier not in('flash','kerry','post') or p_method not in('promptpay','mobile_banking','bank_transfer','card','cod') then raise exception 'ขนส่งหรือวิธีชำระเงินไม่ถูกต้อง'; end if;
 if coalesce(p_ship->>'name','')='' or coalesce(p_ship->>'phone','')!~'^0[0-9]{8,9}$' or coalesce(p_ship->>'address','')='' then raise exception 'ข้อมูลผู้รับไม่ครบ'; end if;
 insert into orders(user_id,carrier,ship_name,ship_phone,ship_address) values(uid,p_carrier,left(p_ship->>'name',100),p_ship->>'phone',left(p_ship->>'address',500)) returning id into oid;
 for it in select * from jsonb_array_elements(p_items) loop
  n:=(it->>'qty')::int; if n not between 1 and 10 then raise exception 'จำนวนไม่ถูกต้อง'; end if;
  update variants set stock=stock-n from products p where variants.id=(it->>'variant_id')::int and p.id=variants.product_id and p.is_active and variants.stock>=n
   returning variants.id, coalesce(p.sale_price,p.price) as price into v;
  if v.id is null then raise exception 'สินค้าหมดหรือไม่พบสินค้า'; end if;
  insert into order_items(order_id,variant_id,qty,unit_price) values(oid,v.id,n,v.price); sub:=sub+v.price*n;
 end loop;
 if coalesce(p_coupon,'')<>'' then
  select * into k from coupons where code=upper(p_coupon) and (expires_at is null or expires_at>now()) and (max_uses is null or used<max_uses) and sub>=min_total;
  if k.id is null then raise exception 'คูปองใช้ไม่ได้'; end if;
  cid:=k.id; disc:=least(sub,coalesce(k.amount_off,0)+floor(sub*coalesce(k.percent_off,0)/100.0)::int);
  update coupons set used=used+1 where id=k.id;
 end if;
 fee:=(case when sub>=2000 then 0 else case p_carrier when 'flash' then 40 when 'kerry' then 50 else 35 end end)+(case when p_method='cod' then 30 else 0 end);
 update orders set subtotal=sub,shipping_fee=fee,discount=disc,total=sub-disc+fee,coupon_id=cid where id=oid;
 insert into payments(order_id,method,amount) values(oid,p_method,sub-disc+fee);   -- status=pending จนกว่าจะยืนยัน
 return jsonb_build_object('id',oid,'total',sub-disc+fee);
end $$;

-- ===== ฟังก์ชันแอดมิน =====
create function admin_set_order(p_id int,p_status text,p_tracking text) returns void language plpgsql security definer set search_path=public as $$
declare prev text;
begin
 if not is_admin() then raise exception 'ไม่มีสิทธิ์'; end if;
 if p_status not in('pending','paid','packed','shipped','done','cancelled') then raise exception 'สถานะไม่ถูกต้อง'; end if;
 select status into prev from orders where id=p_id; if prev is null then raise exception 'ไม่พบออเดอร์'; end if;
 update orders set status=p_status,tracking_no=nullif(left(p_tracking,50),'') where id=p_id;
 if p_status='paid' then update payments set status='paid',paid_at=now() where order_id=p_id; end if;  -- ใช้ยืนยันโอนเงินด้วยมือ; บัตร/PromptPay จะยืนยันจาก Webhook (เฟส 4)
 if p_status='cancelled' and prev<>'cancelled' then update variants v set stock=stock+i.qty from order_items i where i.order_id=p_id and i.variant_id=v.id; end if;
end $$;
create function admin_report() returns json language plpgsql security definer set search_path=public as $$
begin
 if not is_admin() then raise exception 'ไม่มีสิทธิ์'; end if;
 return json_build_object(
  'orders',(select count(*) from orders where status<>'cancelled'),
  'revenue',(select coalesce(sum(total),0) from orders where status in('paid','packed','shipped','done')),
  'top',(select coalesce(json_agg(t),'[]'::json) from (select p.name_th,sum(i.qty)::int qty from order_items i join variants v on v.id=i.variant_id
    join products p on p.id=v.product_id join orders o on o.id=i.order_id where o.status in('paid','packed','shipped','done') group by p.id order by qty desc limit 5) t));
end $$;
revoke all on function create_order(jsonb,jsonb,text,text,text),admin_set_order(int,text,text),admin_report() from public,anon;
grant execute on function create_order(jsonb,jsonb,text,text,text),admin_set_order(int,text,text),admin_report() to authenticated;

-- ===== ที่เก็บรูปสินค้า (ทุกคนดูได้ แอดมินอัปโหลด/ลบได้) =====
insert into storage.buckets(id,name,public) values('products','products',true) on conflict do nothing;
create policy "admin upload" on storage.objects for insert to authenticated with check(bucket_id='products' and is_admin());
create policy "admin delete" on storage.objects for delete to authenticated using(bucket_id='products' and is_admin());
