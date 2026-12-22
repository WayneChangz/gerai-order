-- Dim Chikroll. Sos dan seasoning dari poster gerai. Harga dari pemilik: 1 RM12, 2 RM23.
insert into public.stall (id, name, tagline) values (1, 'Dim Chikroll', 'Sekali gigit, memang nak lagi!');

insert into public.categories (id, name, sort) values ('00000000-0000-4000-8000-000000000001', 'Chicken roll', 1);

insert into public.menu_items (category_id, name, description, price_sen, deal_qty, deal_price_sen, image, options, sort) values
  ('00000000-0000-4000-8000-000000000001', 'Chikroll', 'Pilih sos dan seasoning kegemaran anda', 1200, 2, 2300, 'art:chikroll',
   '[{"id":"sos","name":"Sauce filling","type":"one","choices":[{"id":"sos-smoke-bbq","name":"Smoke BBQ","price_sen":0},{"id":"sos-garchee","name":"Garchee","price_sen":0,"tag":"Highly recommended"},{"id":"sos-korean-spicy","name":"Korean Spicy","price_sen":0}]},{"id":"seasoning","name":"Seasoning","type":"one","choices":[{"id":"sea-garlic-herb","name":"Garlic Herb","price_sen":0},{"id":"sea-spicy-korean","name":"Spicy Korean","price_sen":0},{"id":"sea-bbq","name":"BBQ","price_sen":0}]}]', 1);
