#!/usr/bin/env bash
# Regenerate the web app's TypeScript types from the VentureLab API's OpenAPI
# schema. The API's Pydantic models are the single source of truth.
# CI fails if the committed types are out of date.
set -euo pipefail
cd "$(dirname "$0")/.."

out="apps/venturelab-web/src/lib/api/schema.d.ts"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

SUPABASE_URL=https://example.supabase.co \
DATABASE_URL=postgresql://unused@127.0.0.1:1/unused \
APP_ENV=development \
  uv run --quiet python -c "
import json
from venturelab_api.main import create_app
print(json.dumps(create_app().openapi(), indent=2))
" > "$tmp/openapi.json"

pnpm --filter venturelab-web exec openapi-typescript "$tmp/openapi.json" --default-non-nullable false -o "$PWD/$out" >/dev/null
echo "Wrote $out"
