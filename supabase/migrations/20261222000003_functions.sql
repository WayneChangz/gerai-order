-- Hari niaga bertukar pukul 5 pagi, jadi gerai malam yang lepas 12 tak mula semula nombor.
create or replace function gerai.business_date(t timestamptz default now()) returns date
language sql stable set search_path = gerai, pg_temp as $$ select ((t at time zone 'Asia/Kuala_Lumpur') - interval '5 hours')::date $$;

create or replace function gerai.normalize_phone(p text) returns text
language plpgsql immutable set search_path = gerai, pg_temp as $$
declare d text := regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g');
begin
  if d like '60%' then d := substr(d, 2); end if;
  if d !~ '^01[0-9]{8,9}$' then raise exception 'Nombor telefon tak betul. Contoh: 012-345 6789'; end if;
  return d;
end $$;

create or replace function gerai.get_storefront() returns jsonb
language sql stable security definer set search_path = gerai, pg_temp as $$
  select jsonb_build_object(
    'stall', (select jsonb_build_object(
      'name', name, 'tagline', tagline, 'phone', phone, 'location_text', location_text, 'maps_url', maps_url, 'notice', notice,
      'is_open', coalesce(open_until > now(), false), 'open_until', open_until, 'prep_minutes', prep_minutes,
      'accept_cash', accept_cash, 'accept_qr', accept_qr) from stall),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'sort', sort) order by sort, name), '[]') from categories),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'category_id', category_id, 'name', name, 'description', description,
        'price_sen', price_sen, 'deal_qty', deal_qty, 'deal_price_sen', deal_price_sen, 'image', image, 'options', options, 'stock_left', stock_left, 'sort', sort,
        'is_sold_out', is_sold_out or coalesce(stock_left = 0, false)) order by sort, name), '[]')
      from menu_items where is_active))
$$;

create or replace function gerai._order_json(o gerai.orders) returns jsonb
language sql stable security definer set search_path = gerai, pg_temp as $$
  select jsonb_build_object('token', o.token, 'number', o.number, 'business_date', o.business_date, 'status', o.status,
    'customer_name', o.customer_name, 'note', o.note, 'pickup_at', o.pickup_at, 'total_sen', o.total_sen, 'discount_sen', o.discount_sen,
    'payment_method', o.payment_method, 'payment_claimed_at', o.payment_claimed_at, 'paid_at', o.paid_at, 'refunded_at', o.refunded_at,
    'cancel_reason', o.cancel_reason, 'created_at', o.created_at, 'cooking_at', o.cooking_at, 'ready_at', o.ready_at, 'collected_at', o.collected_at,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'choices', i.choices, 'note', i.note, 'qty', i.qty, 'line_total_sen', i.line_total_sen) order by i.sort)
              from order_items i where i.order_id = o.id),
    'ahead', case when o.status in ('new', 'cooking') then
        (select count(*) from orders x where x.status in ('new', 'cooking') and x.created_at < o.created_at) else 0 end,
    'stall', (select jsonb_build_object('name', s.name, 'phone', s.phone, 'location_text', s.location_text, 'maps_url', s.maps_url,
        'prep_minutes', s.prep_minutes,
        'qr_image_url', case when o.payment_method = 'qr' then s.qr_image_url else '' end,
        'qr_account_name', case when o.payment_method = 'qr' then s.qr_account_name else '' end) from stall s))
$$;

-- Buat order. Harga, pilihan dan stok semua disemak di sini, bukan dipercayai dari telefon pelanggan.
create or replace function gerai.place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = gerai, pg_temp as $$
declare
  s stall; o orders; it jsonb; m menu_items; g jsonb; c jsonb; picked text[]; labels text[]; n_in_group int; matched int;
  unit int; q int; total int := 0; disc int := 0; n int; i int := 0; ref uuid := (p->>'client_ref')::uuid;
  counter boolean := coalesce(p->>'source', 'online') = 'kaunter'; nm text := trim(coalesce(p->>'name', '')); ph text := '';
  pick timestamptz := nullif(p->>'pickup_at', '')::timestamptz; meth pay_method; bd date := business_date(); need record;
begin
  if ref is null then raise exception 'client_ref diperlukan'; end if;
  if counter and not gerai.is_staff() then raise exception 'Hanya staf boleh buat order kaunter'; end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') = 0 then raise exception 'Order masih kosong'; end if;
  if jsonb_array_length(p->'items') > 40 then raise exception 'Terlalu banyak jenis item dalam satu order'; end if;

  -- Kunci pembilang hari ini: semua order beratur di sini, jadi nombor dan had tak boleh berlanggar.
  insert into order_counters (business_date) values (bd) on conflict do nothing;
  perform 1 from order_counters where business_date = bd for update;

  select * into o from orders where client_ref = ref;
  if found then return _order_json(o); end if;

  select * into s from stall;
  meth := coalesce(nullif(p->>'payment_method', ''), 'cash')::pay_method;
  if not counter then
    if s.open_until is null or s.open_until <= now() then raise exception 'Gerai dah tutup, order tak boleh dihantar'; end if;
    if length(nm) not between 1 and 40 then raise exception 'Isi nama untuk pickup'; end if;
    ph := normalize_phone(p->>'phone');
    if (meth = 'cash' and not s.accept_cash) or (meth = 'qr' and not s.accept_qr) then raise exception 'Cara bayaran ini tak diterima sekarang'; end if;
    if (select count(*) from orders where status in ('new', 'cooking', 'ready')) >= s.max_active_orders then
      raise exception 'Gerai tengah penuh order. Cuba lagi sekejap lagi';
    end if;
    if (select count(*) from orders where customer_phone = ph and status in ('new', 'cooking', 'ready')) >= 3 then
      raise exception 'Nombor telefon ini masih ada 3 order yang belum diambil';
    end if;
    if pick is not null then
      if pick > s.open_until then raise exception 'Masa pickup melepasi waktu tutup'; end if;
      if pick < now() + make_interval(mins => greatest(s.prep_minutes - 2, 0)) then raise exception 'Masa pickup terlalu awal. Pilih masa lain'; end if;
    end if;
  end if;

  -- Kunci item ikut turutan id supaya dua order serentak tak deadlock.
  perform 1 from menu_items where id in (select (x->>'item_id')::uuid from jsonb_array_elements(p->'items') x) order by id for update;
  for need in select (x->>'item_id')::uuid as id, sum((x->>'qty')::int) as qty from jsonb_array_elements(p->'items') x group by 1 loop
    select * into m from menu_items where id = need.id and is_active;
    if not found then raise exception 'Ada item yang dah tiada dalam menu. Semak semula order'; end if;
    if m.is_sold_out or m.stock_left = 0 then raise exception '% dah habis', m.name; end if;
    if m.stock_left < need.qty then raise exception '% tinggal % sahaja', m.name, m.stock_left; end if;
    update menu_items set stock_left = stock_left - need.qty where id = m.id and stock_left is not null;
  end loop;

  update order_counters set last_number = last_number + 1 where business_date = bd returning last_number into n;
  insert into orders (client_ref, business_date, number, source, customer_name, customer_phone, note, pickup_at, total_sen, payment_method)
  values (ref, bd, n, case when counter then 'kaunter' else 'online' end, left(nm, 40), ph, left(trim(coalesce(p->>'note', '')), 200), pick, 0, meth)
  returning * into o;

  for it in select * from jsonb_array_elements(p->'items') loop
    q := (it->>'qty')::int;
    if q is null or q not between 1 and 50 then raise exception 'Kuantiti mesti antara 1 hingga 50'; end if;
    select * into m from menu_items where id = (it->>'item_id')::uuid;
    unit := m.price_sen; labels := '{}'; matched := 0;
    select coalesce(array_agg(distinct x), '{}') into picked from jsonb_array_elements_text(coalesce(it->'choices', '[]')) x;
    for g in select * from jsonb_array_elements(m.options) loop
      n_in_group := 0;
      for c in select * from jsonb_array_elements(g->'choices') loop
        if (c->>'id') = any(picked) then
          n_in_group := n_in_group + 1; unit := unit + coalesce((c->>'price_sen')::int, 0); labels := labels || (c->>'name');
        end if;
      end loop;
      if g->>'type' = 'one' and n_in_group <> 1 then raise exception 'Pilih satu % untuk %', lower(g->>'name'), m.name; end if;
      matched := matched + n_in_group;
    end loop;
    if matched <> cardinality(picked) then raise exception 'Pilihan untuk % dah berubah. Semak semula order', m.name; end if;
    insert into order_items (order_id, menu_item_id, name, choices, note, qty, unit_price_sen, line_total_sen, sort)
    values (o.id, m.id, m.name, array_to_string(labels, ', '), left(trim(coalesce(it->>'note', '')), 120), q, unit, unit * q, i);
    total := total + unit * q; i := i + 1;
  end loop;

  -- Harga set dikira atas semua unit makanan yang sama dalam order, walaupun perisa berlainan.
  with d as (select oi.menu_item_id mid, min(oi.sort) first_line, (sum(oi.qty) / mi.deal_qty) * (mi.deal_qty * mi.price_sen - mi.deal_price_sen) v
             from order_items oi join menu_items mi on mi.id = oi.menu_item_id where oi.order_id = o.id and mi.deal_qty is not null
             group by oi.menu_item_id, mi.deal_qty, mi.price_sen, mi.deal_price_sen),
       u as (update order_items oi set deal_discount_sen = d.v from d where oi.order_id = o.id and oi.menu_item_id = d.mid and oi.sort = d.first_line returning d.v)
  select coalesce(sum(v), 0) into disc from u;
  total := total - disc;

  if p ? 'expected_total_sen' and (p->>'expected_total_sen')::int <> total then
    raise exception 'Harga menu baru berubah. Semak semula order';
  end if;
  update orders set total_sen = total, discount_sen = disc where id = o.id returning * into o;
  return _order_json(o);
end $$;

create or replace function gerai.get_order(p_token uuid) returns jsonb
language sql stable security definer set search_path = gerai, pg_temp as $$
  select _order_json(o) from orders o where token = p_token
$$;

create or replace function gerai._restock(p_order uuid) returns void
language sql security definer set search_path = gerai, pg_temp as $$
  update menu_items m set stock_left = m.stock_left + x.q
  from (select menu_item_id, sum(qty) q from order_items where order_id = p_order group by 1) x
  where m.id = x.menu_item_id and m.stock_left is not null
$$;

create or replace function gerai.cancel_my_order(p_token uuid) returns jsonb
language plpgsql security definer set search_path = gerai, pg_temp as $$
declare o orders;
begin
  select * into o from orders where token = p_token for update;
  if not found then raise exception 'Order tak dijumpai'; end if;
  if o.status <> 'new' then raise exception 'Order dah mula dimasak, tak boleh dibatalkan di sini. Hubungi gerai'; end if;
  if o.paid_at is not null or o.payment_claimed_at is not null then raise exception 'Order ini dah dibayar. Hubungi gerai untuk batal dan pulangan duit'; end if;
  update orders set status = 'cancelled', cancelled_at = now(), cancel_reason = 'Dibatalkan pelanggan' where id = o.id returning * into o;
  perform _restock(o.id);
  return _order_json(o);
end $$;

create or replace function gerai.claim_payment(p_token uuid) returns jsonb
language plpgsql security definer set search_path = gerai, pg_temp as $$
declare o orders;
begin
  update orders set payment_claimed_at = coalesce(payment_claimed_at, now())
   where token = p_token and payment_method = 'qr' and status <> 'cancelled' returning * into o;
  if not found then raise exception 'Order tak dijumpai'; end if;
  return _order_json(o);
end $$;

-- Papan nombor: nombor sahaja, tiada nama atau telefon.
create or replace function gerai.get_board() returns jsonb
language sql stable security definer set search_path = gerai, pg_temp as $$
  select jsonb_build_object('name', (select name from stall),
    'cooking', (select coalesce(jsonb_agg(number order by created_at), '[]') from orders where status = 'cooking'),
    'ready', (select coalesce(jsonb_agg(number order by ready_at desc), '[]') from orders where status = 'ready'))
$$;

create or replace function gerai.set_order_status(p_id uuid, p_status gerai.order_status, p_reason text default '') returns void
language plpgsql security definer set search_path = gerai, pg_temp as $$
declare o orders;
begin
  if not gerai.is_staff() then raise exception 'Tiada kebenaran'; end if;
  select * into o from orders where id = p_id for update;
  if not found then raise exception 'Order tak dijumpai'; end if;
  if o.status = p_status then return; end if;
  if not ((o.status, p_status) in (('new','cooking'),('cooking','ready'),('ready','collected'),
      ('cooking','new'),('ready','cooking'),('collected','ready'),
      ('new','cancelled'),('cooking','cancelled'),('ready','cancelled'))) then
    raise exception 'Order #% dah berubah status. Skrin akan dikemas kini', o.number;
  end if;
  if p_status = 'collected' and o.paid_at is null then raise exception 'Order #% belum dibayar', o.number; end if;
  update orders set status = p_status,
    cooking_at = case when p_status = 'cooking' then coalesce(cooking_at, now()) when p_status = 'new' then null else cooking_at end,
    ready_at = case when p_status = 'ready' then coalesce(ready_at, now()) when p_status in ('new','cooking') then null else ready_at end,
    collected_at = case when p_status = 'collected' then now() else null end,
    cancelled_at = case when p_status = 'cancelled' then now() end,
    cancel_reason = case when p_status = 'cancelled' then left(coalesce(p_reason, ''), 120) else '' end
  where id = p_id;
  if p_status = 'cancelled' then perform _restock(p_id); end if;
end $$;

-- p_method null = buang tanda bayar (tersalah tekan).
create or replace function gerai.set_order_paid(p_id uuid, p_method gerai.pay_method) returns void
language plpgsql security definer set search_path = gerai, pg_temp as $$
begin
  if not gerai.is_staff() then raise exception 'Tiada kebenaran'; end if;
  update orders set paid_at = case when p_method is null then null else coalesce(paid_at, now()) end,
    paid_by = case when p_method is null then null else auth.uid() end,
    payment_method = coalesce(p_method, payment_method)
  where id = p_id and status in ('new', 'cooking', 'ready');
  if not found then raise exception 'Bayaran order ini tak boleh diubah lagi'; end if;
end $$;

create or replace function gerai.mark_refunded(p_id uuid) returns void
language plpgsql security definer set search_path = gerai, pg_temp as $$
begin
  if not gerai.is_staff() then raise exception 'Tiada kebenaran'; end if;
  update orders set refunded_at = now() where id = p_id and status = 'cancelled' and paid_at is not null and refunded_at is null;
  if not found then raise exception 'Tiada bayaran untuk dipulangkan'; end if;
end $$;

create or replace function gerai.set_open_until(p_until timestamptz) returns void
language plpgsql security definer set search_path = gerai, pg_temp as $$
begin
  if not gerai.is_staff() then raise exception 'Tiada kebenaran'; end if;
  if p_until is not null and (p_until <= now() or p_until > now() + interval '24 hours') then raise exception 'Masa tutup tak betul'; end if;
  update stall set open_until = p_until where id = 1;
end $$;

-- Staf biasa boleh tanda habis dan ubah baki, tapi bukan harga.
create or replace function gerai.set_item_stock(p_id uuid, p_sold_out boolean, p_stock int) returns void
language plpgsql security definer set search_path = gerai, pg_temp as $$
begin
  if not gerai.is_staff() then raise exception 'Tiada kebenaran'; end if;
  update menu_items set is_sold_out = p_sold_out, stock_left = p_stock where id = p_id;
end $$;

create or replace function gerai.sales_report(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = gerai, pg_temp as $$
begin
  if not gerai.is_owner() then raise exception 'Tiada kebenaran'; end if;
  if p_to < p_from or p_to - p_from > 366 then raise exception 'Julat tarikh tak betul'; end if;
  return (with s as (select * from orders where business_date between p_from and p_to and paid_at is not null and status <> 'cancelled')
    select jsonb_build_object(
      'total_sen', (select coalesce(sum(total_sen), 0) from s),
      'orders', (select count(*) from s),
      'cash_sen', (select coalesce(sum(total_sen), 0) from s where payment_method = 'cash'),
      'qr_sen', (select coalesce(sum(total_sen), 0) from s where payment_method = 'qr'),
      'cancelled', (select count(*) from orders where business_date between p_from and p_to and status = 'cancelled'),
      'unrefunded_sen', (select coalesce(sum(total_sen), 0) from orders where business_date between p_from and p_to and status = 'cancelled' and paid_at is not null and refunded_at is null),
      'days', (select jsonb_agg(jsonb_build_object('date', d::date, 'total_sen', coalesce(t.v, 0), 'orders', coalesce(t.n, 0)) order by d)
               from generate_series(p_from, p_to, interval '1 day') d
               left join (select business_date, sum(total_sen) v, count(*) n from s group by 1) t on t.business_date = d::date),
      'items', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'qty', q, 'total_sen', v) order by q desc, name), '[]')
               from (select i.name, sum(i.qty) q, sum(i.line_total_sen - i.deal_discount_sen) v from order_items i join s on s.id = i.order_id group by 1) z),
      'choices', (select coalesce(jsonb_agg(jsonb_build_object('name', c, 'qty', q) order by q desc, c), '[]')
               from (select c, sum(i.qty) q from order_items i join s on s.id = i.order_id cross join lateral unnest(string_to_array(i.choices, ', ')) c where c <> '' group by 1) z)));
end $$;

-- Supabase bagi EXECUTE pada anon secara automatik. Tarik semua, kemudian buka yang perlu sahaja.
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'gerai' and p.prokind = 'f'
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('get_storefront','place_order','get_order','cancel_my_order','claim_payment','get_board') then
      execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.proname in ('is_staff','is_owner','join','set_order_status','set_order_paid','mark_refunded','set_open_until','set_item_stock','sales_report') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table gerai.orders;
  end if;
end $$;

-- Gambar menu dan QR bayaran. Semua boleh tengok, hanya pemilik boleh muat naik.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('gerai-gambar', 'gerai-gambar', true, 1048576, array['image/webp','image/jpeg','image/png']) on conflict (id) do nothing;
    create policy gerai_gambar_insert on storage.objects for insert to authenticated with check (bucket_id = 'gerai-gambar' and gerai.is_owner());
    create policy gerai_gambar_delete on storage.objects for delete to authenticated using (bucket_id = 'gerai-gambar' and gerai.is_owner());
    create policy gerai_gambar_select on storage.objects for select to authenticated using (bucket_id = 'gerai-gambar' and gerai.is_owner());
  end if;
end $$;
