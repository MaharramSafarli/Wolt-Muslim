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
- **Budget: zero.** No payment card anywhere (rules out Firebase Blaze, Google Maps, Firebase Storage).
- **Strong security** is a priority.
- The owner is non-technical: give short, numbered, click-by-click steps; all setup must be doable in a browser.

## Current state (end of first session)
Code is on branch `ccr-1c35f63c-a56hed` (the repo's only/default branch).

- **Backend today = Firebase free Spark plan** (Auth + Firestore only). No server code: apps write to Firestore,
  `firebase/firestore.rules` enforces roles/status transitions/fields. Tested on emulators (`cd firebase && npm test`:
  full order flow + ~20 cheating attempts, all pass). Weakness: order prices come from the buyer's app (seller app
  shows a red warning on mismatch) and there is no push when an app is fully closed.
- **DECISION TAKEN: migrate the backend to Supabase** (free tier, no card) for stronger security —
  plan in `docs/SUPABASE_MIGRATION.md`. That is the next task. The owner has NOT yet created Firebase or
  Supabase projects, so there is no data to migrate.
- Maps: Leaflet + OpenStreetMap in a WebView (`packages/shared/src/components/AppMap.tsx`, Leaflet inlined in
  `components/map/leafletAssets.ts`, regenerate with `node packages/shared/build-leaflet.js`).
  Routes: OSRM public server; search: Photon; reverse geocode: Nominatim (`packages/shared/src/maps.ts`).
- Photos: optional free Cloudinary unsigned upload (`packages/shared/src/photos.ts`).
- CI (GitHub Actions): `android.yml` builds 3 APKs (expo prebuild + gradle, artifacts `halalgo-*-apk`),
  `checks.yml` typecheck + emulator test, `firebase-deploy.yml` deploys rules + creates admin via secrets.
  Last known: commit 463d4fd — Checks green and Android APKs green (run 46259555496, all 3 APKs built).

## Layout
```
apps/buyer | apps/courier | apps/seller   Expo SDK 58 apps (expo-router, routes in src/app/)
packages/shared                          everything shared: auth, ops (order logic), UI kit, map, screens
  src/ops.ts        all order/admin operations (placeOrder, orderAction, pushCourierLocation, rateOrder, ...)
  src/auth.ts       phone+password login (phone -> synthetic email `994XXXXXXXXX@phone.halalgo.app`)
  src/firebase.ts   Firebase init (RN persistence), errorMessage()
  src/notifications.ts / push.ts   in-app banner + local phone notifications from the user's notification feed
  src/components/   ui.tsx, Screen, AppMap, OrderTrackingScreen, OrderActions, AuthScreens, PartnerScreen, AppShell ...
  app-config.js     shared Expo config (reads root .env / CI env: FIREBASE_*, CLOUDINARY_*, MAP_TILES_URL)
firebase/          firestore.rules, indexes, scripts/seed.ts (admin + --demo data), scripts/e2e.ts
```
Order lifecycle: PLACED → (seller accept + prep time) PREPARING → (courier claims from pool) → READY →
PICKED_UP → DELIVERED; or REJECTED / CANCELLED. Courier pool = orders with courierId null in PREPARING/READY;
first courier to claim wins; one active delivery per courier. Courier GPS every ~5 s via background task
(`apps/courier/src/location.ts`), copied onto the active order with live ETA; "arriving" notice within 300 m.
Delivery fee = base + 0.50 AZN/km after 2 km (`packages/shared/src/geo.ts`).

## Commands
- `npm install` (root, npm workspaces) · `npm run typecheck`
- Bundle check: `cd apps/<app> && FIREBASE_API_KEY=x FIREBASE_PROJECT_ID=demo EXPO_OFFLINE=1 CI=1 npx expo export --platform android --output-dir /tmp/x`
- Backend test: `cd firebase && npm test` (Firebase emulators; needs Java 21)

## Gotchas learned in this environment
- Expo SDK 58 is newer than training data: check `node_modules/*/build/*.d.ts` instead of guessing APIs.
  docs.expo.dev and api.expo.dev are blocked here → `npx expo install` fails; use versions from
  `node_modules/expo/bundledNativeModules.json` with plain `npm i`. Use `EXPO_OFFLINE=1` for expo CLI.
- Tabs import: `expo-router/js-tabs`. Routes live in `src/app/`.
- `react-native-webview` class typing collapses to `never` → cast (see AppMap.tsx).
- `getReactNativePersistence` exists only in Firebase's RN build; accessed via a typed cast in firebase.ts.
- Firebase emulators here must run with the proxy unset (`env -u HTTPS_PROXY -u https_proxy`, already in `npm test`).
- Only ONE copy of the `firebase` JS package may be installed (root); a second copy breaks `doc()` in tests.
- CI: no `cache: gradle` in setup-java (android/ is generated during the build); gradle step retries once.
- Android SDK can't be downloaded in this sandbox → APKs are only built on GitHub Actions.
- GitHub MCP tools (actions_list / get_job_logs / actions_run_trigger) work for watching CI.

## Conventions
- UI strings in Azerbaijani; money in qəpik integers; phones normalised to `+994XXXXXXXXX`.
- Wolt-like design tokens in `packages/shared/src/theme.ts` (primary #009DE0).
- Commit to the branch above; never put secrets in the repo (`.env`, service-account JSON are gitignored).
