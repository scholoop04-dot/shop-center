-- รันหลัง supabase.sql: ฟังก์ชันสินค้าขายดีสำหรับหน้าแรก (คืนเฉพาะข้อมูลสินค้า ไม่เปิดเผยข้อมูลออเดอร์)
create or replace function best_sellers(lim int default 8) returns setof products
language sql security definer stable set search_path=public as $$
 select p.* from products p
 join (select v.product_id, sum(i.qty) q from order_items i join variants v on v.id=i.variant_id join orders o on o.id=i.order_id
       where o.status in('paid','packed','shipped','done') group by v.product_id) s on s.product_id=p.id
 where p.is_active order by s.q desc limit least(lim,24)
$$;
grant execute on function best_sellers(int) to anon, authenticated;
