-- MENU CONTOH. Nama, harga dan pilihan di bawah cuma rekaan; tukar dalam Gerai > Menu.
insert into public.stall (id, name, tagline, location_text) values (1, 'Gerai Contoh', 'Order dulu, sampai terus ambil', 'Tepi jalan (isi lokasi gerai)');

insert into public.categories (id, name, sort) values
  ('00000000-0000-4000-8000-000000000001', 'Nasi & mi', 1),
  ('00000000-0000-4000-8000-000000000002', 'Burger & sate', 2),
  ('00000000-0000-4000-8000-000000000003', 'Kuih & goreng', 3),
  ('00000000-0000-4000-8000-000000000004', 'Air', 4);

insert into public.menu_items (category_id, name, description, price_sen, image, options, sort) values
  ('00000000-0000-4000-8000-000000000001', 'Nasi lemak ayam', 'Ayam goreng, sambal, telur, timun, kacang dan ikan bilis', 850, 'art:nasi-lemak',
   '[{"id":"sambal","name":"Sambal","type":"one","choices":[{"id":"s-biasa","name":"Sambal biasa","price_sen":0},{"id":"s-lebih","name":"Sambal lebih","price_sen":50},{"id":"s-asing","name":"Sambal asing","price_sen":0}]},{"id":"tambah","name":"Tambah","type":"many","choices":[{"id":"t-telur","name":"Telur mata","price_sen":150},{"id":"t-ayam","name":"Ayam seketul lagi","price_sen":450}]}]', 1),
  ('00000000-0000-4000-8000-000000000001', 'Mi goreng mamak', 'Mi kuning, tauhu, taugeh dan telur', 700, 'art:mi-goreng',
   '[{"id":"pedas","name":"Tahap pedas","type":"one","choices":[{"id":"p-kurang","name":"Kurang pedas","price_sen":0},{"id":"p-biasa","name":"Pedas biasa","price_sen":0},{"id":"p-lebih","name":"Lebih pedas","price_sen":0}]},{"id":"tambah","name":"Tambah","type":"many","choices":[{"id":"t-telur","name":"Telur mata","price_sen":150}]}]', 2),
  ('00000000-0000-4000-8000-000000000001', 'Nasi goreng kampung', 'Ikan bilis, kangkung dan cili padi', 750, 'art:nasi-goreng',
   '[{"id":"pedas","name":"Tahap pedas","type":"one","choices":[{"id":"p-kurang","name":"Kurang pedas","price_sen":0},{"id":"p-biasa","name":"Pedas biasa","price_sen":0},{"id":"p-lebih","name":"Lebih pedas","price_sen":0}]}]', 3),
  ('00000000-0000-4000-8000-000000000002', 'Burger daging special', 'Daging dibalut telur, sos cili dan mayonis', 750, 'art:burger',
   '[{"id":"tambah","name":"Tambah","type":"many","choices":[{"id":"t-keju","name":"Keju","price_sen":100},{"id":"t-daging","name":"Daging sekeping lagi","price_sen":300}]},{"id":"buang","name":"Tak nak","type":"many","choices":[{"id":"b-bawang","name":"Tanpa bawang","price_sen":0},{"id":"b-sos","name":"Tanpa sos cili","price_sen":0}]}]', 1),
  ('00000000-0000-4000-8000-000000000002', 'Sate ayam (10 cucuk)', 'Dengan kuah kacang, nasi impit dan timun', 1200, 'art:sate', '[]', 2),
  ('00000000-0000-4000-8000-000000000003', 'Pisang goreng (5 keping)', 'Pisang goreng panas dan rangup', 500, 'art:pisang-goreng',
   '[{"id":"cicah","name":"Cicah","type":"one","choices":[{"id":"c-kosong","name":"Kosong","price_sen":0},{"id":"c-kicap","name":"Sambal kicap","price_sen":50},{"id":"c-keju","name":"Keju dan coklat","price_sen":200}]}]', 1),
  ('00000000-0000-4000-8000-000000000003', 'Karipap (3 biji)', 'Inti kentang berempah', 300, 'art:karipap', '[]', 2),
  ('00000000-0000-4000-8000-000000000004', 'Teh ais', 'Teh susu kaw', 300, 'art:teh-ais',
   '[{"id":"manis","name":"Manis","type":"one","choices":[{"id":"m-biasa","name":"Manis biasa","price_sen":0},{"id":"m-kurang","name":"Kurang manis","price_sen":0}]}]', 1),
  ('00000000-0000-4000-8000-000000000004', 'Sirap limau', 'Sirap ros dengan perahan limau', 300, 'art:sirap', '[]', 2);
