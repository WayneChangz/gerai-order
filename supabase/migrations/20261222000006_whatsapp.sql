-- "Berapa minit lagi" pada order, dan barisan mesej WhatsApp kepada pelanggan.
-- Barisan hanya diisi bila stall.wa_auto dihidupkan, iaitu selepas akaun WhatsApp rasmi (Meta) siap.
alter table gerai.orders add column eta_at timestamptz;
alter table gerai.stall add column wa_auto boolean not null default false;

create table gerai.wa_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references gerai.orders(id) on delete cascade,
  kind text not null check (kind in ('pending', 'cooking', 'eta', 'ready', 'cancelled')),
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed', 'skipped')),
  error text not null default '',
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  done_at timestamptz
);
create index wa_messages_order on gerai.wa_messages (order_id);
create index wa_messages_open on gerai.wa_messages (created_at) where status in ('queued', 'sending');
alter table gerai.wa_messages enable row level security;
create policy wa_read on gerai.wa_messages for select to authenticated using (gerai.is_staff());
revoke all on gerai.wa_messages from public, anon, authenticated;
grant select on gerai.wa_messages to authenticated;

create or replace function gerai._wa_enqueue() returns trigger
language plpgsql security definer set search_path = gerai, pg_temp as $$
declare k text;
begin
  if new.customer_phone = '' or not (select wa_auto from stall) then return null; end if;
  if tg_op = 'INSERT' then k := 'pending';
  elsif new.status is distinct from old.status then
    -- Mesej lama yang belum keluar dah tak betul lagi, termasuk bila staf tekan Undur.
    update wa_messages set status = 'skipped', done_at = now() where order_id = new.id and status = 'queued';
    k := case when old.status = 'new' and new.status = 'cooking' then 'cooking'
              when old.status = 'cooking' and new.status = 'ready' then 'ready'
              when new.status = 'cancelled' and new.cancel_reason <> 'Dibatalkan pelanggan' then 'cancelled' end;
  elsif new.status = 'cooking' and new.eta_at is not null and new.eta_at is distinct from old.eta_at then
    update wa_messages set status = 'skipped', done_at = now() where order_id = new.id and status = 'queued';
    k := 'eta';
  end if;
  if k is not null then insert into wa_messages (order_id, kind) values (new.id, k); end if;
  return null;
end $$;
create trigger wa_enqueue after insert or update of status, eta_at on gerai.orders for each row execute function gerai._wa_enqueue();

-- Satu tekan: "siap dalam N minit". Order baru terus bertukar kepada dimasak.
create or replace function gerai.set_order_eta(p_id uuid, p_minutes int) returns void
language plpgsql security definer set search_path = gerai, pg_temp as $$
declare o orders;
begin
  if not gerai.is_staff() then raise exception 'Tiada kebenaran'; end if;
  if p_minutes is null or p_minutes not between 1 and 180 then raise exception 'Minit mesti antara 1 hingga 180'; end if;
  select * into o from orders where id = p_id for update;
  if not found then raise exception 'Order tak dijumpai'; end if;
  if o.status not in ('new', 'cooking') then raise exception 'Order #% dah berubah status. Skrin akan dikemas kini', o.number; end if;
  update orders set status = 'cooking', cooking_at = coalesce(cooking_at, now()), eta_at = now() + make_interval(mins => p_minutes) where id = p_id;
end $$;

-- Undur ke "baru" buang janji masa yang lama.
create or replace function gerai._clear_eta() returns trigger language plpgsql set search_path = gerai, pg_temp as $$
begin new.eta_at := null; return new; end $$;
create trigger clear_eta before update of status on gerai.orders for each row when (new.status = 'new' and old.status <> 'new') execute function gerai._clear_eta();

create or replace function gerai._order_json(o gerai.orders) returns jsonb
language sql stable security definer set search_path = gerai, pg_temp as $$
  select jsonb_build_object('token', o.token, 'number', o.number, 'business_date', o.business_date, 'status', o.status,
    'customer_name', o.customer_name, 'note', o.note, 'pickup_at', o.pickup_at, 'eta_at', o.eta_at, 'total_sen', o.total_sen, 'discount_sen', o.discount_sen,
    'payment_method', o.payment_method, 'payment_claimed_at', o.payment_claimed_at, 'paid_at', o.paid_at, 'refunded_at', o.refunded_at,
    'cancel_reason', o.cancel_reason, 'created_at', o.created_at, 'cooking_at', o.cooking_at, 'ready_at', o.ready_at, 'collected_at', o.collected_at,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'choices', i.choices, 'note', i.note, 'qty', i.qty, 'line_total_sen', i.line_total_sen) order by i.sort)
              from order_items i where i.order_id = o.id),
    'ahead', case when o.status in ('new', 'cooking') then
        (select count(*) from orders x where x.status in ('new', 'cooking') and x.created_at < o.created_at) else 0 end,
    'stall', (select jsonb_build_object('name', s.name, 'phone', s.phone, 'location_text', s.location_text, 'maps_url', s.maps_url,
        'prep_minutes', s.prep_minutes, 'wa_auto', s.wa_auto,
        'qr_image_url', case when o.payment_method = 'qr' then s.qr_image_url else '' end,
        'qr_account_name', case when o.payment_method = 'qr' then s.qr_account_name else '' end) from stall s))
$$;

-- Dua fungsi untuk Edge Function gerai-wa sahaja (service_role). Setiap mesej diambil sekali; yang tersangkut tak dihantar semula
-- sebab mungkin dah sampai, dan yang lebih 30 minit dibuang sebab dah lapuk.
create or replace function gerai.wa_claim(p_limit int default 20) returns jsonb
language plpgsql security definer set search_path = gerai, pg_temp as $$
declare r jsonb;
begin
  update wa_messages set status = 'failed', error = 'tiada jawapan', done_at = now() where status = 'sending' and claimed_at < now() - interval '10 minutes';
  update wa_messages set status = 'skipped', done_at = now() where status = 'queued' and created_at < now() - interval '30 minutes';
  with c as (select id from wa_messages where status = 'queued' order by created_at limit least(greatest(p_limit, 1), 50) for update skip locked),
       u as (update wa_messages w set status = 'sending', claimed_at = now() from c where w.id = c.id returning w.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'kind', u.kind, 'phone', '6' || o.customer_phone, 'name', o.customer_name, 'number', o.number,
      'total_sen', o.total_sen, 'token', o.token, 'reason', o.cancel_reason,
      'minutes', case when o.eta_at is not null then greatest(ceil(extract(epoch from o.eta_at - now()) / 60)::int, 1) end) order by u.created_at), '[]')
    into r from u join orders o on o.id = u.order_id;
  return r;
end $$;

create or replace function gerai.wa_done(p_id uuid, p_ok boolean, p_error text default '') returns void
language sql security definer set search_path = gerai, pg_temp as $$
  update wa_messages set status = case when p_ok then 'sent' else 'failed' end, error = left(coalesce(p_error, ''), 300), done_at = now()
  where id = p_id and status = 'sending'
$$;

revoke execute on function gerai._wa_enqueue(), gerai._clear_eta(), gerai.set_order_eta(uuid, int), gerai.wa_claim(int), gerai.wa_done(uuid, boolean, text) from public, anon, authenticated;
grant execute on function gerai.set_order_eta(uuid, int) to authenticated;
grant usage on schema gerai to service_role;
grant execute on function gerai.wa_claim(int), gerai.wa_done(uuid, boolean, text) to service_role;
