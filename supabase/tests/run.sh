#!/usr/bin/env bash
# Applies the phase 1 migration to a throwaway database and runs the
# assertions. Requires a local Postgres superuser named postgres.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
db="${KEVIN_TEST_DB:-kevin_phase1}"

drop_sql="drop database if exists ${db} with (force);"
create_sql="create database ${db};"

if command -v sudo >/dev/null 2>&1 && sudo -u postgres psql -c 'select 1' >/dev/null 2>&1; then
  psql=(sudo -u postgres psql -v ON_ERROR_STOP=1)
else
  psql=(psql -v ON_ERROR_STOP=1)
fi

"${psql[@]}" -d postgres -c "$drop_sql"
"${psql[@]}" -d postgres -c "$create_sql"
"${psql[@]}" -d "$db" -f "$root/supabase/tests/harness.sql"
"${psql[@]}" -d "$db" -f "$root/supabase/migrations/20261128180000_phase1_robots_and_waitlist.sql"
"${psql[@]}" -d "$db" -f "$root/supabase/tests/assertions.sql"

echo "phase 1 sql checks passed"
