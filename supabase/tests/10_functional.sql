-- Ujian fungsi. Keluar PASS/FAIL bagi setiap kes. Guna pangkalan data baru (run_local.sh).
\set QUIET on
set search_path = gerai, public;
\pset format unaligned
\pset tuples_only on
create function pg_temp.ok(label text, cond boolean) returns text language sql as $$ select case when cond then 'PASS ' else 'FAIL ' end || label $$;
create function pg_temp.fails(label text, q text, want text) returns text language plpgsql as $$
begin execute q; return 'FAIL ' || label || ' (tiada ralat)';
exception when others then return case when sqlerrm ~* want then 'PASS ' else 'FAIL ' end || label || ' [' || sqlerrm || ']'; end $$;
create function pg_temp.login(e text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce((select id::text from auth.users where email = e), ''), false); end $$;
create function pg_temp.item(n text) returns text language sql security definer as $$ select id::text from gerai.menu_items where name like n || '%' $$;
create function pg_temp.oid(n int) returns uuid language sql security definer as $$ select id from gerai.orders where number = n $$;
create function pg_temp.ord(items text, ph text default '012-3456789', extra text default '{}') returns jsonb language sql as $$
  select jsonb_build_object('client_ref', gen_random_uuid(), 'name', 'Aina', 'phone', ph, 'payment_method', 'cash', 'items', items::jsonb) || extra::jsonb $$;
create function pg_temp.bd() returns date language sql security definer as $$ select gerai.business_date() $$;
create temp table t (k text primary key, v jsonb); grant all on t to public;

\o
select pg_temp.ok('tiada apa-apa dicipta dalam public', not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace) and not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace));
select pg_temp.ok('tiada trigger pada auth.users', not exists (select 1 from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal));
create function pg_temp.masuk(e text) returns void language plpgsql as $$
begin perform pg_temp.login(e); set local role authenticated; perform gerai.join(); reset role; end $$;
insert into auth.users(email) values ('orang@luar.my');
\o /dev/null
select pg_temp.masuk('orang@luar.my');
\o
select pg_temp.ok('akaun app lain tak jadi pemilik, walaupun yang pertama', (select count(*) from staff) = 0);
insert into staff_invites(email, full_name, role) values ('Owner@x.my', 'Pemilik', 'owner'), ('Staf@x.my', 'Staf', 'staff'), ('belum@x.my', 'Belum', 'staff');
insert into auth.users(email, email_confirmed_at) values ('owner@x.my', now()), ('staf@x.my', now()), ('belum@x.my', null);
\o
select pg_temp.ok('daftar sahaja belum beri akses', (select count(*) from staff) = 0);
\o /dev/null
select pg_temp.masuk('owner@x.my'); 
\o /dev/null
select pg_temp.masuk('staf@x.my'); 
\o /dev/null
select pg_temp.masuk('staf@x.my'); 
\o /dev/null
select pg_temp.masuk('belum@x.my');
\o
select pg_temp.ok('pemilik dijemput dapat akses pemilik', (select role from staff where email = 'owner@x.my') = 'owner');
select pg_temp.ok('staf dijemput dapat akses staf', (select role from staff where email = 'staf@x.my') = 'staff');
select pg_temp.ok('emel belum disahkan tak dapat akses', (select count(*) from staff) = 2);
select pg_temp.login(null);

set role anon;
\o
select pg_temp.ok('pelanggan nampak menu', jsonb_array_length(get_storefront()->'items') = 9);
\o
select pg_temp.fails('pelanggan tak boleh baca order terus', 'select * from orders', 'permission denied');
\o
select pg_temp.fails('pelanggan tak boleh baca menu_items terus', 'select * from menu_items', 'permission denied');
\o
select pg_temp.fails('pelanggan tak boleh panggil join', 'select gerai.join()', 'permission denied');
select pg_temp.fails('pelanggan tak boleh ubah status', format('select set_order_status(%L, ''ready'')', gen_random_uuid()), 'permission denied');
\o
select pg_temp.fails('order ditolak bila gerai tutup', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Karipap') || '","qty":1}]')), 'tutup');
reset role;

\o /dev/null
select pg_temp.login('orang@luar.my'); set role authenticated;
\o
select pg_temp.fails('orang luar tak boleh buka gerai', 'select set_open_until(now() + interval ''5 hours'')', 'Tiada kebenaran');
\o
select pg_temp.ok('orang luar tak nampak apa-apa', (select count(*) from orders) + (select count(*) from staff) + (select count(*) from menu_items) = 0);
reset role;

\o /dev/null
select pg_temp.login('staf@x.my'); set role authenticated;
\o /dev/null
select set_open_until(now() + interval '5 hours');
\o
select pg_temp.ok('staf boleh buka gerai', (get_storefront()->'stall'->>'is_open')::boolean);
update menu_items set price_sen = 1;
\o
select pg_temp.ok('staf tak boleh ubah harga', not exists (select 1 from menu_items where price_sen = 1));
\o
select pg_temp.fails('staf tak nampak laporan jualan', 'select sales_report(current_date, current_date)', 'Tiada kebenaran');
\o /dev/null
select set_item_stock(pg_temp.item('Karipap')::uuid, false, 3);
reset role;
\o /dev/null
select pg_temp.login(null);

set role anon;
insert into t select 'a', place_order(pg_temp.ord('[{"item_id":"' || pg_temp.item('Nasi lemak') || '","qty":2,"choices":["s-lebih","t-telur"]},{"item_id":"' || pg_temp.item('Karipap') || '","qty":2}]'));
\o
select pg_temp.ok('nombor pertama hari ini ialah 1', (select v->>'number' from t where k = 'a') = '1');
\o
select pg_temp.ok('jumlah dikira server: 2x(8.50+0.50+1.50)+2x3.00 = 27.00', (select v->>'total_sen' from t where k = 'a') = '2700');
\o
select pg_temp.ok('pilihan direkod', (select v#>>'{items,0,choices}' from t where k = 'a') = 'Sambal lebih, Telur mata');
\o
select pg_temp.ok('telefon tak dipulangkan pada pautan', not (select v ? 'customer_phone' from t where k = 'a'));
\o
select pg_temp.fails('stok harian dijaga', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Karipap') || '","qty":1},{"item_id":"' || pg_temp.item('Karipap') || '","qty":1}]')), 'tinggal 1');
\o
select pg_temp.fails('pilihan wajib', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Nasi lemak') || '","qty":1}]')), 'Pilih satu');
\o
select pg_temp.fails('dua pilihan wajib serentak ditolak', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Nasi lemak') || '","qty":1,"choices":["s-lebih","s-biasa"]}]')), 'Pilih satu');
\o
select pg_temp.fails('pilihan tak wujud ditolak', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Sate') || '","qty":1,"choices":["percuma"]}]')), 'dah berubah');
\o
select pg_temp.fails('kuantiti negatif ditolak', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Sate') || '","qty":-3}]')), 'Kuantiti');
\o
select pg_temp.fails('harga lama ditolak', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Sate') || '","qty":1}]', '0123456789', '{"expected_total_sen":900}')), 'Harga menu');
\o
select pg_temp.fails('telefon salah ditolak', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Sate') || '","qty":1}]', '12345')), 'telefon');
\o
select pg_temp.fails('QR ditolak bila belum diaktifkan', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Sate') || '","qty":1}]', '0123456789', '{"payment_method":"qr"}')), 'bayaran');
\o
select pg_temp.fails('pelanggan tak boleh guna order kaunter', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Sate') || '","qty":1}]', '0123456789', '{"source":"kaunter"}')), 'staf');
\o
select pg_temp.fails('pickup lepas waktu tutup ditolak', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Sate') || '","qty":1}]', '0123456789', jsonb_build_object('pickup_at', now() + interval '6 hours')::text)), 'tutup');
insert into t select 'b', place_order(pg_temp.ord('[{"item_id":"' || pg_temp.item('Sate') || '","qty":1}]', '+60 12-345 6789'));
\o
select pg_temp.ok('order ditolak tadi tak melangkau nombor', (select v->>'number' from t where k = 'b') = '2');
insert into t values ('p', pg_temp.ord('[{"item_id":"' || pg_temp.item('Karipap') || '","qty":1}]'));
insert into t select 'c', place_order((select v from t where k = 'p'));
\o
select pg_temp.ok('tekan hantar dua kali tak jadi dua order', place_order((select v from t where k = 'p'))->>'number' = '3');
\o
select pg_temp.fails('item habis tak boleh diorder', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Karipap') || '","qty":1}]', '0199999999')), 'habis');
\o
select pg_temp.fails('had 3 order aktif satu nombor telefon', format('select place_order(%L)', pg_temp.ord('[{"item_id":"' || pg_temp.item('Sate') || '","qty":1}]')), '3 order');
\o
select pg_temp.ok('batal order baru', cancel_my_order((select (v->>'token')::uuid from t where k = 'c'))->>'status' = 'cancelled');
\o
select pg_temp.ok('stok pulang bila batal', (select (x->>'stock_left')::int from jsonb_array_elements(get_storefront()->'items') x where x->>'name' like 'Karipap%') = 1);
\o
select pg_temp.ok('token salah tak dapat apa-apa', get_order(gen_random_uuid()) is null);
reset role;

\o /dev/null
select pg_temp.login('staf@x.my'); set role authenticated;
\o
select pg_temp.fails('tak boleh lompat status', format('select set_order_status(%L, ''collected'')', pg_temp.oid(1)), 'berubah status');
\o /dev/null
select set_order_status(pg_temp.oid(1), 'cooking');
reset role; set role anon;
\o
select pg_temp.fails('pelanggan tak boleh batal bila dah dimasak', format('select cancel_my_order(%L)', (select v->>'token' from t where k = 'a')), 'dimasak');
\o
select pg_temp.ok('papan nombor: sedang disediakan', get_board()->'cooking' = '[1]');
reset role; set role authenticated;
\o /dev/null
select set_order_status(pg_temp.oid(1), 'ready');
\o
select pg_temp.ok('papan nombor: siap', get_board()->'ready' = '[1]');
\o
select pg_temp.fails('tak boleh serah kalau belum bayar', format('select set_order_status(%L, ''collected'')', pg_temp.oid(1)), 'belum dibayar');
\o /dev/null
select set_order_paid(pg_temp.oid(1), 'cash');
\o /dev/null
select set_order_status(pg_temp.oid(1), 'collected');
\o
select pg_temp.ok('order diserah', (select status = 'collected' and paid_by is not null from orders where number = 1));
\o /dev/null
select set_order_paid(pg_temp.oid(2), 'qr');
\o /dev/null
select set_order_status(pg_temp.oid(2), 'cancelled', 'Arang habis');
\o
select pg_temp.ok('batal order berbayar perlukan pulangan', (select paid_at is not null and refunded_at is null from orders where number = 2));
insert into t select 'k', place_order(pg_temp.ord('[{"item_id":"' || pg_temp.item('Teh ais') || '","qty":1,"choices":["m-biasa"]}]', '', '{"source":"kaunter","name":""}'));
\o
select pg_temp.ok('order kaunter tanpa nama dan telefon', (select v->>'number' from t where k = 'k') = '4');
\o
select pg_temp.fails('staf tak boleh ubah order terus', 'update orders set total_sen = 0', 'permission denied');
\o /dev/null
select set_order_paid(pg_temp.oid(4), 'qr');
reset role;

\o /dev/null
select pg_temp.login('owner@x.my'); set role authenticated;
insert into t select 'r', sales_report(pg_temp.bd(), pg_temp.bd());
\o
select pg_temp.ok('jualan: 27.00 tunai + 3.00 QR, order batal tak dikira', (select v->>'total_sen' = '3000' and v->>'cash_sen' = '2700' and v->>'qr_sen' = '300' and v->>'orders' = '2' from t where k = 'r'));
\o
select pg_temp.ok('laporan tunjuk duit belum dipulangkan', (select v->>'unrefunded_sen' from t where k = 'r') = '1200');
select mark_refunded(pg_temp.oid(2));
\o
select pg_temp.ok('pulangan direkod', sales_report(pg_temp.bd(), pg_temp.bd())->>'unrefunded_sen' = '0');
\o
select pg_temp.fails('pemilik tak boleh buang peranan sendiri', 'update staff set role = ''staff'' where email = ''owner@x.my''', 'peranan sendiri');
update staff set is_active = false where email = 'staf@x.my';
\o
select pg_temp.fails('QR perlukan gambar QR', 'update stall set accept_qr = true', 'check');
update stall set accept_qr = true, qr_image_url = 'https://contoh/qr.png';
delete from menu_items where name like 'Sate%';
\o
select pg_temp.ok('padam menu tak rosakkan order lama', (select name from order_items i join orders o on o.id = i.order_id where o.number = 2) like 'Sate%');
reset role;
\o /dev/null
select pg_temp.login('staf@x.my'); set role authenticated;
\o
select pg_temp.fails('staf dinyahaktif hilang akses', format('select set_order_status(%L, ''cooking'')', gen_random_uuid()), 'Tiada kebenaran');
reset role;
\o /dev/null
select pg_temp.login(null); set role anon;
insert into t select 'q', place_order(pg_temp.ord('[{"item_id":"' || pg_temp.item('Sirap') || '","qty":1}]', '0177777777', '{"payment_method":"qr"}'));
\o
select pg_temp.ok('order QR dapat gambar QR gerai', (select v#>>'{stall,qr_image_url}' from t where k = 'q') = 'https://contoh/qr.png');
\o
select pg_temp.ok('pelanggan boleh lapor dah bayar, tapi bukan sahkan', (select v->>'payment_claimed_at' is not null and v->>'paid_at' is null from claim_payment((select (v->>'token')::uuid from t where k = 'q')) v));
reset role;
\o
select pg_temp.ok('hari niaga bertukar 5 pagi', business_date('2026-12-23 01:00+08') = '2026-12-22' and business_date('2026-12-23 05:00+08') = '2026-12-23');
