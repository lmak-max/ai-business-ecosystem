#!/usr/bin/env bash
# Run the Python tests, including the database ones, against the local Supabase
# database started with `supabase start` (or `supabase db start`).
set -euo pipefail
cd "$(dirname "$0")/.."

ADMIN_URL="${TEST_ADMIN_DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
API_PASSWORD="${LOCAL_API_DB_PASSWORD:-local-dev-only}"

# Local database only: give the API role a known password so it can log in.
psql "$ADMIN_URL" -q -v ON_ERROR_STOP=1 \
  -c "alter role venturelab_api login password '${API_PASSWORD}'" >/dev/null

export TEST_ADMIN_DATABASE_URL="$ADMIN_URL"
export TEST_API_DATABASE_URL="${TEST_API_DATABASE_URL:-postgresql://venturelab_api:${API_PASSWORD}@127.0.0.1:54322/postgres}"
exec uv run pytest -ra "$@"
