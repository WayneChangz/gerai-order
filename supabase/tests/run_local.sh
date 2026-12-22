#!/usr/bin/env bash
# Rebuild the local test database from migrations. Usage: supabase/tests/run_local.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${DB:-gerai_test}
su postgres -c "dropdb --if-exists $DB; createdb $DB"
for f in supabase/tests/00_supabase_shim.sql supabase/migrations/*.sql; do
  su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB " < "$f" 2>&1 | grep -v wal_level | grep -v 'HINT:  Set wal_level' || true
done
su postgres -c "psql -qAt -d $DB" < supabase/tests/04_chikroll.sql
su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB" < supabase/tests/05_menu_fixture.sql
echo "migrations applied to $DB"
