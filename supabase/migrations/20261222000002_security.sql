-- Siapa boleh buat apa. Pelanggan (anon) tak boleh baca mana-mana jadual terus;
-- semua akses pelanggan lalu fungsi dalam 0003.

create or replace function gerai.is_staff() returns boolean
language sql stable security definer set search_path = gerai, pg_temp as $$
  select exists (select 1 from staff where id = auth.uid() and is_active)
$$;
create or replace function gerai.is_owner() returns boolean
language sql stable security definer set search_path = gerai, pg_temp as $$
  select exists (select 1 from staff where id = auth.uid() and is_active and role = 'owner')
$$;

-- Akaun auth dikongsi dengan app lain, jadi ada akaun tak bermakna ada akses di sini.
-- App panggil join() selepas log masuk; akses diberi hanya kalau emel itu ada jemputan terbuka.
-- Pemilik pertama dijemput terus dalam SQL (lihat README).
create or replace function gerai.join() returns void
language plpgsql security definer set search_path = gerai, pg_temp as $$
declare u record; inv staff_invites;
begin
  if auth.uid() is null or exists (select 1 from staff where id = auth.uid()) then return; end if;
  select id, email into u from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if not found then return; end if;
  update staff_invites set accepted_at = now() where lower(email) = lower(u.email) and accepted_at is null returning * into inv;
  if found then
    insert into staff (id, full_name, email, role) values (u.id, inv.full_name, u.email, inv.role) on conflict do nothing;
  end if;
end $$;

create or replace function gerai.staff_guard() returns trigger
language plpgsql security definer set search_path = gerai, pg_temp as $$
begin
  if auth.uid() is null then return new; end if;
  if old.id = auth.uid() and (new.role, new.is_active) is distinct from (old.role, old.is_active) then
    raise exception 'Anda tak boleh ubah peranan sendiri';
  end if;
  return new;
end $$;
create trigger staff_guard before update on gerai.staff for each row execute function gerai.staff_guard();

alter table gerai.stall enable row level security;
alter table gerai.staff enable row level security;
alter table gerai.staff_invites enable row level security;
alter table gerai.categories enable row level security;
alter table gerai.menu_items enable row level security;
alter table gerai.order_counters enable row level security;
alter table gerai.orders enable row level security;
alter table gerai.order_items enable row level security;

create policy stall_read on gerai.stall for select to authenticated using (gerai.is_staff());
create policy stall_edit on gerai.stall for update to authenticated using (gerai.is_owner()) with check (gerai.is_owner());

create policy staff_read on gerai.staff for select to authenticated using (id = auth.uid() or gerai.is_owner());
create policy staff_edit on gerai.staff for update to authenticated using (gerai.is_owner()) with check (gerai.is_owner());
create policy invites_all on gerai.staff_invites for all to authenticated using (gerai.is_owner()) with check (gerai.is_owner());

create policy cat_read on gerai.categories for select to authenticated using (gerai.is_staff());
create policy cat_write on gerai.categories for all to authenticated using (gerai.is_owner()) with check (gerai.is_owner());
create policy menu_read on gerai.menu_items for select to authenticated using (gerai.is_staff());
create policy menu_write on gerai.menu_items for all to authenticated using (gerai.is_owner()) with check (gerai.is_owner());

-- Order hanya boleh dibaca terus; perubahan mesti lalu fungsi.
create policy orders_read on gerai.orders for select to authenticated using (gerai.is_staff());
create policy order_items_read on gerai.order_items for select to authenticated using (gerai.is_staff());

revoke all on all tables in schema gerai from public, anon, authenticated;
grant select, update on gerai.stall, gerai.staff to authenticated;
grant select, insert, update, delete on gerai.staff_invites, gerai.categories, gerai.menu_items to authenticated;
grant select on gerai.orders, gerai.order_items to authenticated;
