#!/usr/bin/env bash
# 20 pelanggan order serentak; hanya 5 karipap tinggal. Mesti 5 berjaya, nombor unik dan berturut, stok 0.
set -uo pipefail
DB=${DB:-gerai_test}; T=$(mktemp -d)
q() { su postgres -c "psql -qtA -d $DB" <<<"set search_path = gerai; $1"; }
q "update stall set open_until = now() + interval '3 hours', accept_cash = true; update menu_items set stock_left = 5, is_sold_out = false where name like 'Karipap%'; truncate orders, order_counters cascade;"
ID=$(q "select id from menu_items where name like 'Karipap%'")
for i in $(seq 10 29); do q "set role anon; select place_order(jsonb_build_object('client_ref', gen_random_uuid(), 'name', 'P$i', 'phone', '01234567$i', 'items', jsonb_build_array(jsonb_build_object('item_id', '$ID', 'qty', 1))))->>'number'" > "$T/$i" 2>&1 & done; wait
NUMS=$(cat "$T"/* | grep -E '^[0-9]+$' | sort -n | tr '\n' ' '); LEFT=$(q "select stock_left from menu_items where id = '$ID'")
echo "nombor: $NUMS| stok: $LEFT"
[ "$NUMS" = "1 2 3 4 5 " ] && [ "$LEFT" = 0 ] && echo "PASS 20 order serentak" || { echo "FAIL serentak"; cat "$T"/*; exit 1; }
