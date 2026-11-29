# Project context (read first)

Food & grocery delivery platform for **Azerbaijan** (Wolt-like UX, own brand). Working name **"Halal Go"**
(final name not decided — keep it in one place: `BRAND` in `packages/shared/src/config.ts` + `apps/*/app.config.js`).

## Owner's requirements (from the conversation)
- **Three separate Android apps**: buyer, courier, seller. Admin panel lives inside the seller app
  (logging in with the ADMIN account shows the admin tabs). Web version wanted later (not built yet).
- **Sellers cannot self-register**: "Tərəfdaş ol" form / WhatsApp / call → admin creates the seller account.
  Couriers self-register → admin approves. Buyers self-register.
- Live order tracking: ETA, courier location on map, notifications at every step.
- Language **Azerbaijani**, currency **AZN** (stored as integer qəpik), payment **cash only** for now.
- **Budget: zero.** No payment card anywhere (rules out Firebase Blaze, Google Maps, Firebase Storage). Firebase is used
  only for free FCM push (optional).
- **Strong security** is a priority.
- The owner is non-technical: give short, numbered, click-by-click steps; all setup must be doable in a browser.

## Current state (end of second session, 2026-11-29)
Branch `ccr-1c35f63c-a56hed` (default) — the session branch `claude/zen-albattani-03t2po` holds the same commits.

- **Backend = Supabase Free** (migration from Firebase DONE; `firebase/` deleted). Owner has NOT created the Supabase
  project yet — README "Setup" lists the steps; nothing to migrate.
  - `supabase/migrations/20261129000001_init.sql`: schema, RLS (+ column-level GRANTs), SECURITY DEFINER RPCs
    (`place_order` computes prices/fee/total from `products`/`stores`; `seller_*`, `courier_*`, `buyer_cancel`,
    `rate_order`, `admin_*`, `check_promo`, `register_push_token`), `private.*` helpers (not exposed),
    sign-up trigger on `auth.users` (only BUYER or PENDING COURIER), storage bucket `store-images` + policies,
    push trigger (pg_net → Edge Function `push`, URL/secret in `private.settings`).
    Never edit an applied migration: add a new numbered file.
  - `supabase/functions/`: `admin-create-seller` (service key; checks caller is ADMIN), `push` (FCM HTTP v1,
    shared secret). Both deployed with verify_jwt=false (they check auth themselves).
  - `supabase/scripts/seed.ts`: admin (+ `--demo` data) with the service key.
  - `supabase/tests/`: `run.sh` starts supabase/postgres + gotrue + postgrest + storage-api + nginx in Docker,
    Edge Functions in Deno (`npx deno`) on the host, then `e2e.ts` (~95 checks: full flow + cheating attempts).
    `npm test` from the root. Passes locally. Realtime is not part of the test stack.
- Apps: `packages/shared/src/supabase.ts` (client, AsyncStorage), `rows.ts` (snake_case ↔ camelCase, `*_at` → Date,
  `courierLocation`), `hooks.ts` (`useRows`/`useRow`: select + realtime → reload; `refreshMs` for the courier pool),
  `ops.ts` (RPC wrappers, `insertRow/updateRow/deleteRows`), `errors.ts` (Azerbaijani messages), `photos.ts`
  (Supabase Storage, base64 from image picker), `push.ts` (FCM token → `register_push_token`, only when the build
  has google-services.json → `extra.pushEnabled`).
- Maps unchanged: Leaflet + OSM in a WebView, OSRM/Photon/Nominatim (`packages/shared/src/maps.ts`).
- CI: `checks.yml` (typecheck + `npm test`), `android.yml` (3 APKs; secrets SUPABASE_URL, SUPABASE_ANON_KEY,
  optional GOOGLE_SERVICES_JSON), `supabase-deploy.yml` (manual: link, db push, functions deploy, service key via
  `supabase projects api-keys`, push settings, admin via seed.ts).

Order lifecycle: PLACED → (seller accept + prep time) PREPARING → (courier claims from pool) → READY →
PICKED_UP → DELIVERED; or REJECTED / CANCELLED. Courier pool = orders with courier_id null in PREPARING/READY;
first courier to claim wins (row locks); one active delivery per courier. Courier GPS every ~5 s
(`apps/courier/src/location.ts` → RPC `courier_location`, throttled 2 s server-side) updates order position + ETA;
"arriving" notice within 300 m. Delivery fee = base + 0.50 AZN/km after 2 km (`private.delivery_fee`, mirrored in geo.ts).

## Layout
```
apps/buyer | apps/courier | apps/seller   Expo SDK 58 apps (expo-router, routes in src/app/)
packages/shared                          everything shared: auth, ops, UI kit, map, screens
supabase/                                migrations, functions, scripts/seed.ts, tests/ (workspace, has tsx)
```

## Commands
- `npm install` (root, npm workspaces) · `npm run typecheck` · `npm test` (Docker needed)
- Bundle check: `cd apps/<app> && SUPABASE_URL=https://x.supabase.co SUPABASE_ANON_KEY=x EXPO_OFFLINE=1 CI=1 npx expo export --platform android --output-dir /tmp/x`
- Keep the test stack running for debugging: `KEEP=1 bash supabase/tests/run.sh` (DB on localhost:54322, API :54321)

## Gotchas learned in this environment
- Expo SDK 58 is newer than training data: check `node_modules/*/build/*.d.ts` instead of guessing APIs.
  docs.expo.dev and api.expo.dev are blocked here → `npx expo install` fails; use versions from
  `node_modules/expo/bundledNativeModules.json` with plain `npm i`. Use `EXPO_OFFLINE=1` for expo CLI.
- Tabs import: `expo-router/js-tabs`. Routes live in `src/app/`. Expo provides URL/URLSearchParams (no polyfill needed).
- `react-native-webview` class typing collapses to `never` → cast (see AppMap.tsx).
- Docker: start the daemon with `dockerd &` first. Docker Hub pulls work; GitHub release downloads do not
  (so no Supabase CLI here — `supabase start` is not used; the test stack is hand-made in supabase/tests).
- Deno via `npx deno@2.9.6` needs `DENO_CERT=/root/.ccr/ca-bundle.crt` here (run.sh sets it).
- In the supabase/postgres image `postgres` is NOT superuser (like hosted) — migrations must work for it.
- SECURITY DEFINER functions see current_user = owner; use SECURITY INVOKER when a trigger must know the API role.
- Supabase grants EXECUTE on new functions to anon/authenticated by default — the migration revokes and re-grants.
- Owner's Supabase project exists (2026-11-29, name HalalGo, region ap-northeast-1 Tokyo by mistake); Deploy Supabase
  is green. Hosted quirks: GitHub runners have no IPv6 → db push via session pooler found by trying
  aws-{0,1}-<region>.pooler.supabase.com (owner's fine-grained access token gets 403 on the pooler/api-keys APIs, so the
  service key comes from secret SUPABASE_SERVICE_ROLE_KEY); CLI needs `--yes` in CI; pin setup-cli version (latest →
  rate limit); new projects don't grant table access to service_role → migration 0002.
- `workflow_dispatch` workflows appear in the Actions tab only once they exist on the default branch.
- CI: no `cache: gradle` in setup-java (android/ is generated during the build); gradle step retries once.
- Android SDK can't be downloaded in this sandbox → APKs are only built on GitHub Actions.
- GitHub MCP tools (actions_list / get_job_logs / actions_run_trigger) work for watching CI.

## Conventions
- UI strings in Azerbaijani; money in qəpik integers; phones normalised to `+994XXXXXXXXX`.
- DB columns snake_case; app objects camelCase (convert with rows.ts). Server errors: `raise ... errcode 'P0001'` in Azerbaijani.
- Wolt-like design tokens in `packages/shared/src/theme.ts` (primary #009DE0).
- Commit to the branch above; never put secrets in the repo (`.env`, service-account JSON are gitignored).
