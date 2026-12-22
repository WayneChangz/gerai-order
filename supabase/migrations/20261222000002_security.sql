-- Siapa boleh buat apa. Pelanggan (anon) tak boleh baca mana-mana jadual terus;
-- semua akses pelanggan lalu fungsi dalam 0003.

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where id = auth.uid() and is_active)
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where id = auth.uid() and is_active and role = 'owner')
$$;

-- Akaun pertama jadi pemilik. Lepas tu, hanya emel yang dijemput dapat akses.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv staff_invites;
begin
  perform pg_advisory_xact_lock(7201);
  if not exists (select 1 from staff) then
    insert into staff (id, full_name, email, role)
    values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)), new.email, 'owner');
    return new;
  end if;
  select * into inv from staff_invites where lower(email) = lower(new.email) and accepted_at is null limit 1;
  if found then
    insert into staff (id, full_name, email, role) values (new.id, inv.full_name, new.email, inv.role);
    update staff_invites set accepted_at = now() where id = inv.id;
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.staff_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if old.id = auth.uid() and (new.role, new.is_active) is distinct from (old.role, old.is_active) then
    raise exception 'Anda tak boleh ubah peranan sendiri';
  end if;
  return new;
end $$;
create trigger staff_guard before update on public.staff for each row execute function public.staff_guard();

alter table public.stall enable row level security;
alter table public.staff enable row level security;
alter table public.staff_invites enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.order_counters enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy stall_read on public.stall for select to authenticated using (is_staff());
create policy stall_edit on public.stall for update to authenticated using (is_owner()) with check (is_owner());

create policy staff_read on public.staff for select to authenticated using (id = auth.uid() or is_owner());
create policy staff_edit on public.staff for update to authenticated using (is_owner()) with check (is_owner());
create policy invites_all on public.staff_invites for all to authenticated using (is_owner()) with check (is_owner());

create policy cat_read on public.categories for select to authenticated using (is_staff());
create policy cat_write on public.categories for all to authenticated using (is_owner()) with check (is_owner());
create policy menu_read on public.menu_items for select to authenticated using (is_staff());
create policy menu_write on public.menu_items for all to authenticated using (is_owner()) with check (is_owner());

-- Order hanya boleh dibaca terus; perubahan mesti lalu fungsi.
create policy orders_read on public.orders for select to authenticated using (is_staff());
create policy order_items_read on public.order_items for select to authenticated using (is_staff());

revoke all on all tables in schema public from anon, authenticated;
grant select, update on public.stall, public.staff to authenticated;
grant select, insert, update, delete on public.staff_invites, public.categories, public.menu_items to authenticated;
grant select on public.orders, public.order_items to authenticated;
