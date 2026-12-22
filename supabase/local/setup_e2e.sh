#!/usr/bin/env bash
# Local full-stack test: Postgres + Supabase Auth (GoTrue) + PostgREST behind a tiny proxy on :54321.
set -euo pipefail
cd "$(dirname "$0")/../.."
STACK=${STACK:-/root/stack}
DB=gerai_e2e
su postgres -c "dropdb --if-exists $DB; createdb $DB"
su postgres -c "psql -q -d $DB" <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin noinherit bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname='authenticator') then create role authenticator login password 'authpass' noinherit; end if;
  if not exists (select 1 from pg_roles where rolname='supabase_auth_admin') then create role supabase_auth_admin login password 'authpass' createrole; end if;
end $$;
grant anon, authenticated, service_role to authenticator;
create schema auth authorization supabase_auth_admin;
grant create on database gerai_e2e to supabase_auth_admin;
alter role supabase_auth_admin set search_path = auth;
SQL
echo "db ready"
set -a; . supabase/local/gotrue.env; set +a
"$STACK/auth" migrate >/tmp/gerai/gotrue-migrate.log 2>&1 || { tail -20 /tmp/gerai/gotrue-migrate.log; exit 1; }
su postgres -c "psql -q -d $DB" <<'SQL'
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
do $$ begin if not exists (select 1 from pg_publication where pubname='supabase_realtime') then create publication supabase_realtime; end if; end $$;
SQL
for f in supabase/migrations/*.sql; do
  su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB " < "$f" 2>&1 | grep -v wal_level | grep -v 'HINT:  Set wal_level' || true
done
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB" < supabase/tests/05_menu_fixture.sql
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB" <<<"insert into gerai.staff_invites (email, full_name, role) values ('pemilik@gerai.test', 'Pemilik', 'owner');"
echo "e2e database ready"
