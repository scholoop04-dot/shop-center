-- รันหลัง patch-phase1.sql: ดูส่วนลดคูปองในตะกร้า (ต้องเข้าสู่ระบบ เพื่อกันการสุ่มเดาโค้ด)
create or replace function preview_coupon(p_code text,p_sub int) returns int
language plpgsql security definer stable set search_path=public as $$
declare k coupons;
begin
 select * into k from coupons where code=upper(p_code) and (expires_at is null or expires_at>now()) and (max_uses is null or used<max_uses) and p_sub>=min_total;
 if k.id is null then raise exception 'คูปองใช้ไม่ได้หรือยอดไม่ถึงขั้นต่ำ'; end if;
 return least(p_sub,coalesce(k.amount_off,0)+floor(p_sub*coalesce(k.percent_off,0)/100.0)::int);
end $$;
revoke all on function preview_coupon(text,int) from public,anon;
grant execute on function preview_coupon(text,int) to authenticated;
