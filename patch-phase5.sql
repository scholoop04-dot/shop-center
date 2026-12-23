-- รันหลัง patch-phase4.sql : รีวิว (เฉพาะผู้ซื้อจริง) | รายการโปรดใช้ตาราง wishlist เดิม ไม่ต้องแก้ SQL
create unique index if not exists reviews_one_per_user on reviews(product_id, user_id);   -- 1 คน 1 รีวิวต่อสินค้า (ส่งใหม่ = แทนที่ของเดิม)
drop policy if exists own on reviews;     -- ปิดการเพิ่มรีวิวตรงๆ จากเบราว์เซอร์ ต้องผ่าน add_review เท่านั้น

-- เคยสั่งซื้อและชำระเงินแล้วหรือยัง
create or replace function can_review(p_product int) returns boolean
language sql security definer stable set search_path=public as $$
 select exists(select 1 from orders o join order_items i on i.order_id=o.id join variants v on v.id=i.variant_id
  where o.user_id=auth.uid() and v.product_id=p_product and o.status in('paid','packed','shipped','done'))
$$;

create or replace function add_review(p_product int, p_rating int, p_body text) returns void
language plpgsql security definer set search_path=public as $$
declare v_body text := left(trim(coalesce(p_body,'')),1000);
begin
 if auth.uid() is null then raise exception 'กรุณาเข้าสู่ระบบ'; end if;
 if p_rating not between 1 and 5 then raise exception 'ให้คะแนน 1-5 ดาว'; end if;
 if v_body='' then raise exception 'กรุณาเขียนรีวิว'; end if;
 if not can_review(p_product) then raise exception 'รีวิวได้เฉพาะสินค้าที่คุณสั่งซื้อและชำระเงินแล้ว'; end if;
 insert into reviews(product_id,user_id,rating,body) values(p_product,auth.uid(),p_rating,v_body)
 on conflict (product_id,user_id) do update set rating=excluded.rating, body=excluded.body, created_at=now();
end $$;

-- รายการรีวิวของสินค้า: ชื่อผู้รีวิวแสดงเฉพาะตัวอักษรแรก + *** เพื่อความเป็นส่วนตัว
create or replace function product_reviews(p_product int)
returns table(rating int, body text, created_at timestamptz, reviewer text, mine boolean)
language sql security definer stable set search_path=public as $$
 select r.rating, r.body, r.created_at, coalesce(nullif(left(trim(p.name),1),''),'?')||'***', r.user_id=auth.uid()
 from reviews r left join profiles p on p.id=r.user_id where r.product_id=p_product order by r.created_at desc limit 50
$$;

revoke all on function can_review(int), add_review(int,int,text) from public, anon;
grant execute on function can_review(int), add_review(int,int,text) to authenticated;
grant execute on function product_reviews(int) to anon, authenticated;
