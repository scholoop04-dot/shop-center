-- รันหลัง patch-phase2.sql : ยืนยันการชำระเงิน
-- เรียกได้เฉพาะฝั่งเซิร์ฟเวอร์ (service_role) เบราว์เซอร์/สมาชิก/แอดมินเรียกเองไม่ได้
create or replace function confirm_payment(p_order int, p_charge text, p_amount int) returns void
language plpgsql security definer set search_path=public as $$
declare tot int; st text;
begin
 select total,status into tot,st from orders where id=p_order for update;
 if tot is null then raise exception 'order not found'; end if;
 if tot<>p_amount then raise exception 'amount mismatch'; end if;           -- ยอดที่จ่ายต้องเท่ายอดออเดอร์
 update payments set status='paid', paid_at=coalesce(paid_at,now()), provider_ref=p_charge where order_id=p_order;
 -- เรียกซ้ำได้ปลอดภัย; ถ้าออเดอร์ถูกยกเลิกไปแล้วจะไม่เปลี่ยนสถานะออเดอร์ (แอดมินจะเห็นว่าจ่ายแล้วแต่ยกเลิก ต้องคืนเงินเอง)
 if st='pending' then update orders set status='paid' where id=p_order; end if;
end $$;
revoke all on function confirm_payment(int,text,int) from public, anon, authenticated;
grant execute on function confirm_payment(int,text,int) to service_role;
