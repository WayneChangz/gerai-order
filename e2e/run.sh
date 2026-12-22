#!/usr/bin/env bash
# Reset data, bina, dan jalankan ujian browser penuh. Perlu binari auth dan postgrest dalam $STACK.
set -euo pipefail
cd "$(dirname "$0")/.."
export VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_ANON_KEY=$(node supabase/local/anon_key.mjs)
bash supabase/local/restart_stack.sh > /tmp/gerai/stack.log 2>&1 & A=$!
npx tsc -b && npx vite build --logLevel error & B=$!
wait $A; wait $B
node node_modules/vite/bin/vite.js preview --port 4173 --strictPort --host 127.0.0.1 > /tmp/gerai/prev.log 2>&1 & P=$!
trap 'kill $P' EXIT; sleep 1.5
node e2e/flow.mjs http://127.0.0.1:4173
