-- Order gerai: menu, order online, nombor order harian. Semua duit disimpan dalam sen (integer).

-- Satu projek Supabase dikongsi beberapa app. Semua milik app ini duduk dalam schema gerai;
-- jangan cipta apa-apa dalam public, dan jangan pasang trigger pada auth.users.
create schema gerai;
grant usage on schema gerai to anon, authenticated, service_role;

create type gerai.staff_role as enum ('owner', 'staff');
create type gerai.order_status as enum ('new', 'cooking', 'ready', 'collected', 'cancelled');
create type gerai.pay_method as enum ('cash', 'qr');

create table gerai.stall (
  id int primary key default 1 check (id = 1),
  name text not null default 'Gerai Contoh' check (length(trim(name)) between 1 and 60),
  tagline text not null default '' check (length(tagline) <= 120),
  phone text not null default '',
  location_text text not null default '' check (length(location_text) <= 200),
  maps_url text not null default '' check (maps_url = '' or maps_url ~* '^https://'),
  notice text not null default '' check (length(notice) <= 200),
  close_time time not null default '23:00',
  open_until timestamptz,                        -- null atau dah lepas = tutup
  prep_minutes int not null default 15 check (prep_minutes between 1 and 180),
  max_active_orders int not null default 40 check (max_active_orders between 1 and 500),
  accept_cash boolean not null default true,
  accept_qr boolean not null default false,
  qr_image_url text not null default '',
  qr_account_name text not null default '',
  updated_at timestamptz not null default now(),
  check (accept_cash or accept_qr),
  check (not accept_qr or qr_image_url <> '')
);

create table gerai.staff (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  role gerai.staff_role not null default 'staff',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table gerai.staff_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text not null,
  role gerai.staff_role not null default 'staff',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index staff_invites_open on gerai.staff_invites (lower(email)) where accepted_at is null;

create table gerai.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 40),
  sort int not null default 0
);

create table gerai.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references gerai.categories(id) on delete set null,
  name text not null check (length(trim(name)) between 1 and 80),
  description text not null default '' check (length(description) <= 240),
  price_sen int not null check (price_sen between 0 and 1000000),
  -- Harga set: setiap deal_qty unit (perisa campur pun boleh) berharga deal_price_sen, bukan deal_qty x price_sen.
  deal_qty int check (deal_qty between 2 and 50),
  deal_price_sen int check (deal_price_sen >= 0),
  image text not null default '',                -- 'art:nasi-lemak' atau URL gambar
  -- [{id, name, type: 'one'|'many', choices: [{id, name, price_sen}]}]
  options jsonb not null default '[]' check (jsonb_typeof(options) = 'array'),
  is_active boolean not null default true,       -- false = sorok terus dari menu
  is_sold_out boolean not null default false,
  stock_left int check (stock_left >= 0),        -- null = tak dihadkan
  sort int not null default 0,
  updated_at timestamptz not null default now(),
  check ((deal_qty is null) = (deal_price_sen is null)),
  check (deal_qty is null or deal_price_sen <= deal_qty * price_sen)
);
create index menu_items_category on gerai.menu_items (category_id, sort);

create table gerai.order_counters (
  business_date date primary key,
  last_number int not null default 0
);

create table gerai.orders (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),   -- pautan rahsia pelanggan
  client_ref uuid not null unique,                        -- elak order dua kali kalau tekan dua kali
  business_date date not null,
  number int not null,
  status gerai.order_status not null default 'new',
  source text not null default 'online' check (source in ('online', 'kaunter')),
  customer_name text not null default '',
  customer_phone text not null default '',
  note text not null default '',
  pickup_at timestamptz,                                  -- null = secepat mungkin
  total_sen int not null check (total_sen >= 0),
  discount_sen int not null default 0 check (discount_sen >= 0),   -- jimat dari harga set, dah ditolak dalam total_sen
  payment_method gerai.pay_method not null,
  payment_claimed_at timestamptz,
  paid_at timestamptz,
  paid_by uuid references gerai.staff(id) on delete set null,
  refunded_at timestamptz,
  cancel_reason text not null default '',
  created_at timestamptz not null default now(),
  cooking_at timestamptz,
  ready_at timestamptz,
  collected_at timestamptz,
  cancelled_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (business_date, number)
);
create index orders_active on gerai.orders (status) where status in ('new', 'cooking', 'ready');
create index orders_phone on gerai.orders (customer_phone) where status in ('new', 'cooking', 'ready');

create table gerai.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references gerai.orders(id) on delete cascade,
  menu_item_id uuid references gerai.menu_items(id) on delete set null,
  name text not null,
  choices text not null default '',
  note text not null default '',
  qty int not null check (qty between 1 and 50),
  unit_price_sen int not null check (unit_price_sen >= 0),
  line_total_sen int not null check (line_total_sen >= 0),
  deal_discount_sen int not null default 0,      -- jimat set bagi makanan ini, direkod pada baris pertamanya
  sort int not null default 0
);
create index order_items_order on gerai.order_items (order_id);
create index order_items_menu on gerai.order_items (menu_item_id);

create or replace function gerai.touch_updated_at() returns trigger
language plpgsql set search_path = gerai, pg_temp as $$ begin new.updated_at := now(); return new; end $$;
create trigger stall_touch before update on gerai.stall for each row execute function gerai.touch_updated_at();
create trigger menu_touch before update on gerai.menu_items for each row execute function gerai.touch_updated_at();
create trigger orders_touch before update on gerai.orders for each row execute function gerai.touch_updated_at();
