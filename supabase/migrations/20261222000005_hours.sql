-- Waktu niaga untuk dipaparkan kepada pelanggan. Order sebenar masih ikut suis buka/tutup.
alter table gerai.stall add column hours_text text not null default '' check (length(hours_text) <= 120);

create or replace function gerai.get_storefront() returns jsonb
language sql stable security definer set search_path = gerai, pg_temp as $$
  select jsonb_build_object(
    'stall', (select jsonb_build_object(
      'name', name, 'tagline', tagline, 'phone', phone, 'location_text', location_text, 'maps_url', maps_url, 'notice', notice, 'hours_text', hours_text,
      'is_open', coalesce(open_until > now(), false), 'open_until', open_until, 'prep_minutes', prep_minutes,
      'accept_cash', accept_cash, 'accept_qr', accept_qr) from stall),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'sort', sort) order by sort, name), '[]') from categories),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'category_id', category_id, 'name', name, 'description', description,
        'price_sen', price_sen, 'deal_qty', deal_qty, 'deal_price_sen', deal_price_sen, 'image', image, 'options', options, 'stock_left', stock_left, 'sort', sort,
        'is_sold_out', is_sold_out or coalesce(stock_left = 0, false)) order by sort, name), '[]')
      from menu_items where is_active))
$$;
