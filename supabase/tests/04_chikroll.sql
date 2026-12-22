-- Harga sebenar Dim Chikroll terhadap migrasi asal: 1 RM12, 2 RM23, perisa campur.
\pset format unaligned
\pset tuples_only on
begin;
update public.stall set open_until = now() + interval '3 hours';
create function pg_temp.beli(variadic q int[]) returns jsonb language sql security definer as $$
  select public.place_order(jsonb_build_object('client_ref', gen_random_uuid(), 'name', 'A', 'phone', '01' || (10000000 + (random() * 89999999)::int),
    'items', (select jsonb_agg(jsonb_build_object('item_id', (select id from public.menu_items), 'qty', n, 'choices', jsonb_build_array((array['sos-garchee','sos-smoke-bbq','sos-korean-spicy'])[i], 'sea-bbq'))) from unnest(q) with ordinality x(n, i)))) $$;
select case when got = want then 'PASS ' else 'FAIL ' end || label || ' = ' || got from (values
  ('1 chikroll', (pg_temp.beli(1)->>'total_sen')::int, 1200), ('2 sama perisa', (pg_temp.beli(2)->>'total_sen')::int, 2300),
  ('2 lain perisa', (pg_temp.beli(1, 1)->>'total_sen')::int, 2300), ('3 campur', (pg_temp.beli(2, 1)->>'total_sen')::int, 3500),
  ('4 campur', (pg_temp.beli(1, 1, 2)->>'total_sen')::int, 4600), ('jimat direkod untuk 5', (pg_temp.beli(5)->>'discount_sen')::int, 200)) t(label, got, want);
select case when sum(line_total_sen - deal_discount_sen) = (select sum(total_sen) from public.orders) then 'PASS' else 'FAIL' end || ' jumlah baris sama dengan jumlah order' from public.order_items;
rollback;
