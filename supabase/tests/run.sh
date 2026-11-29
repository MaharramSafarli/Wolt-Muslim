#!/usr/bin/env bash
# Starts a local Supabase in Docker (database, auth, REST, storage + the Edge Functions in Deno),
# applies supabase/migrations, seeds demo data and runs the end-to-end + security test.
#   npm test            (from the repository root)
# Needs Docker and Node 22. Everything is removed again at the end.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd ../.. && pwd)"

export JWT_SECRET="local-test-jwt-secret-with-at-least-32-characters"
jwt() { node -e '
  const c = require("crypto"); const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const h = b({ alg: "HS256", typ: "JWT" }), p = b({ role: process.argv[1], iss: "supabase", iat: 1700000000, exp: 4000000000 });
  console.log(h + "." + p + "." + c.createHmac("sha256", process.env.JWT_SECRET).update(h + "." + p).digest("base64url"));' "$1"; }
export ANON_KEY="$(jwt anon)" SERVICE_ROLE_KEY="$(jwt service_role)"
export SUPABASE_URL="http://localhost:54321" SUPABASE_ANON_KEY="$ANON_KEY" SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY"
export PGPASSWORD=postgres
PSQL=(psql -h localhost -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
[ -f /root/.ccr/ca-bundle.crt ] && export DENO_CERT=/root/.ccr/ca-bundle.crt  # sandbox proxy (not needed on GitHub)

FN_PID=""
cleanup() {
  [ -n "$FN_PID" ] && kill "$FN_PID" 2>/dev/null || true
  pkill -f tests/functions-server.ts 2>/dev/null || true
  [ "${KEEP:-}" = 1 ] || docker compose down -v --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker compose down -v --remove-orphans >/dev/null 2>&1 || true
pkill -f tests/functions-server.ts 2>/dev/null || true
echo "▶ starting local Supabase…"
docker compose up -d --quiet-pull db auth storage >/dev/null 2>&1

wait_for() { # $1 = SQL that must return 't'
  for _ in $(seq 1 90); do
    [ "$("${PSQL[@]}" -tAc "$1" 2>/dev/null || true)" = t ] && return 0
    sleep 2
  done
  echo "timeout waiting for: $1"; docker compose logs --tail 50; exit 1
}
wait_for "select to_regclass('auth.users') is not null and exists (select 1 from information_schema.columns where table_schema='auth' and table_name='users' and column_name='is_anonymous')"
wait_for "select to_regclass('storage.buckets') is not null and exists (select 1 from information_schema.columns where table_schema='storage' and table_name='buckets' and column_name='allowed_mime_types')"

echo "▶ applying migrations…"
for f in ../migrations/*.sql; do "${PSQL[@]}" -f "$f"; done

docker compose up -d --quiet-pull rest gateway >/dev/null 2>&1
docker compose restart rest storage >/dev/null 2>&1  # reload the schema cache
docker compose restart gateway >/dev/null 2>&1        # nginx must pick up the restarted services' addresses

echo "▶ starting Edge Functions (Deno)…"
(cd "$ROOT/supabase" && SUPABASE_URL="$SUPABASE_URL" SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" PUSH_SECRET=test-secret \
  npx --yes deno@2.9.6 run --quiet --allow-net --allow-env --allow-read tests/functions-server.ts) &
FN_PID=$!

ready=""
for i in $(seq 1 120); do
  rest=$(curl -s -o /dev/null -w '%{http_code}' "$SUPABASE_URL/rest/v1/stores?select=id" -H "apikey: $ANON_KEY" || true)
  auth=$(curl -s -o /dev/null -w '%{http_code}' "$SUPABASE_URL/auth/v1/health" || true)
  fn=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$SUPABASE_URL/functions/v1/push" || true)
  if [ "$rest" = 200 ] && [ "$auth" = 200 ] && [ "$fn" = 401 ]; then ready=1; break; fi
  # the REST API sometimes starts before the schema is in place: restart it once
  if [ "$i" = 30 ] && [ "$rest" != 200 ]; then docker compose restart rest >/dev/null 2>&1; docker compose restart gateway >/dev/null 2>&1; fi
  sleep 2
done
[ -n "$ready" ] || { echo "local Supabase did not start (rest=$rest auth=$auth functions=$fn)"; docker compose logs --tail 30 rest auth; exit 1; }

echo "▶ seeding demo data…"
cd "$ROOT/supabase"
CI_TEST=1 npx tsx scripts/seed.ts --demo

echo "▶ end-to-end + security test"
npx tsx tests/e2e.ts
