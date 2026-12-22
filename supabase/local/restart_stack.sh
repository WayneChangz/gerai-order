#!/usr/bin/env bash
# Reset the e2e DB and (re)start Supabase Auth, PostgREST and the gateway on :54321.
set -euo pipefail
cd "$(dirname "$0")/../.."
P=/tmp/gerai
for s in gotrue postgrest proxy; do [ -f $P/$s.pid ] && kill "$(cat $P/$s.pid)" 2>/dev/null || true; done
sleep 1
supabase/local/setup_e2e.sh >/dev/null
set -a; . supabase/local/gotrue.env; set +a
nohup "${STACK:-/root/stack}/auth" > $P/gotrue.log 2>&1 & echo $! > $P/gotrue.pid
nohup "${STACK:-/root/stack}/postgrest" supabase/local/postgrest.conf > $P/postgrest.log 2>&1 & echo $! > $P/postgrest.pid
nohup node supabase/local/proxy.mjs > $P/proxy.log 2>&1 & echo $! > $P/proxy.pid
sleep 3; curl -sf localhost:54321/auth/v1/health >/dev/null && curl -s -o /dev/null -w "rest %{http_code}\n" localhost:54321/rest/v1/
