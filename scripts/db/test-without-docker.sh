#!/usr/bin/env bash
# Run the migrations and pgTAP tests against a plain local PostgreSQL server,
# for machines without Docker. Needs psql, a server you can create databases
# on, and the pgTAP extension installed (e.g. apt install postgresql-16-pgtap).
#
#   PGHOST=localhost PGUSER=postgres scripts/db/test-without-docker.sh
#
# The preferred route is `supabase db start && supabase test db`, which uses
# the real Supabase Postgres image. This script is a faster approximation.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB="abe_test_$$"

psql -v ON_ERROR_STOP=1 -q -d postgres -c "create database $DB" >/dev/null
trap 'psql -q -d postgres -c "drop database if exists $DB" >/dev/null' EXIT

run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" "$@"; }

run -f "$ROOT/scripts/db/local_auth_stub.sql" >/dev/null
for f in "$ROOT"/supabase/migrations/*.sql; do
  run -f "$f" >/dev/null
done
run -c "create extension if not exists pgtap" >/dev/null

status=0
for t in "$ROOT"/supabase/tests/database/*.test.sql; do
  echo "# $(basename "$t")"
  out="$(run -f "$t" 2>&1)" || status=1
  echo "$out" | sed -n '/^ *\(ok\|not ok\|1\.\.\|#\)/p' | sed 's/^ *//'
  if echo "$out" | grep -qE '^ *not ok|ERROR'; then status=1; echo "$out" | grep -E 'ERROR|#' ; fi
done
exit $status
