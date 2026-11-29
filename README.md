# Halal Go — delivery platform (working name)

Food and grocery delivery for Azerbaijan: Azerbaijani UI, AZN, cash payment.
**Three separate Android apps**, set up to run **completely free** (no payment card anywhere):

| App | Package | Who | Sign-up |
|---|---|---|---|
| **Halal Go** | `az.halalgo.buyer` | Customers | Self sign-up (phone + password) |
| **Halal Go Kuryer** | `az.halalgo.courier` | Couriers | Self sign-up → **admin approves** |
| **Halal Go Biznes** | `az.halalgo.biznes` | Restaurants & shops, **and the admin** | **No sign-up.** Businesses use "Tərəfdaş ol" (form / WhatsApp / call); the admin creates their account |

## What it runs on (all free)

| Part | Service | Cost |
|---|---|---|
| Login, database, live updates, photos | **Supabase Free** (Auth + PostgreSQL + Realtime + Storage 1 GB) | free, no card |
| Server logic | Database functions in `supabase/migrations` + 2 Edge Functions | free |
| Push when an app is closed (optional) | Firebase **Cloud Messaging only** (free Spark project) | free, no card |
| Maps | OpenStreetMap (Leaflet) | free, no key |
| Road routes & times / address search | OSRM, Photon, Nominatim (OpenStreetMap) | free, no key |
| Building the APKs | GitHub Actions | free |

**Security:** the apps can only *ask*; the server decides. Every table has Row Level Security; orders can
only be changed through database functions that check who is calling and the order status, and
**the server reads prices from the menu and computes fee, discount and total itself** — a modified app
cannot order cheaper, accept another restaurant's order or approve itself. `npm test` replays the full
order flow plus ~60 cheating attempts against a real local Supabase.

**Free-tier catches** (check https://supabase.com/pricing, numbers change): 500 MB database, 1 GB photos,
2 free projects, and **a project with no traffic for ~7 days is paused** — open the dashboard and click
*Restore project* (data is kept). Normal daily app use keeps it awake.

## Repository layout

```
apps/buyer        Customer app
apps/courier      Courier app (+ background GPS)
apps/seller       Seller + admin app
packages/shared   Code used by all apps: login, UI kit, map, order operations (src/ops.ts)
supabase/
  migrations/         tables, security rules (RLS) and server functions (place_order, courier_claim …)
  functions/          Edge Functions: admin-create-seller, push (FCM)
  scripts/seed.ts     creates the admin (+ demo data)
  tests/              local Supabase in Docker + end-to-end and cheating test (npm test)
.github/workflows/
  android.yml          builds the 3 APKs
  checks.yml           type checks + backend test
  supabase-deploy.yml  sets up the Supabase project and creates the admin (run manually)
```

---

## Setup — everything in the browser, no card

You need: a GitHub account (you have it) and about 20 minutes.

### 1. Create the Supabase project
1. Open https://supabase.com → **Start your project** → **Continue with GitHub**.
2. **New project** → Organization: your personal one (plan **Free**) →
   - Project name: `halalgo`
   - Database Password: click **Generate a password**, then **copy it into a safe note** (you need it in step 3)
   - Region: **Central EU (Frankfurt)**
   → **Create new project**. Wait ~2 minutes until it is ready.
3. Left menu **Authentication** → **Sign In / Providers** → **Email** → switch **Confirm email OFF** → **Save**.
   (Logins are phone + password; no e-mails or SMS are sent.)

### 2. Copy 4 values from Supabase
1. Left menu ⚙️ **Project Settings** → **General** → copy **Project ID** (looks like `abcdefghijklmnop`).
2. ⚙️ **Project Settings** → **Data API** → copy **Project URL** (`https://abcdefghijklmnop.supabase.co`).
3. ⚙️ **Project Settings** → **API Keys** → copy the **anon public** key (or the **Publishable key**, starts with `sb_publishable_`).
   This key is meant to be inside the apps — it is not a secret.
4. Click your avatar (top right) → **Account preferences** → **Access Tokens** → **Generate new token** →
   name `github` → copy it (shown only once).

### 3. Add GitHub secrets
On GitHub open this repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**,
once for each row:

| Name | Value |
|---|---|
| `SUPABASE_PROJECT_REF` | Project ID from 2.1 |
| `SUPABASE_URL` | Project URL from 2.2 |
| `SUPABASE_ANON_KEY` | anon / publishable key from 2.3 |
| `SUPABASE_ACCESS_TOKEN` | token from 2.4 |
| `SUPABASE_DB_PASSWORD` | database password from 1.2 |
| `SUPABASE_SERVICE_ROLE_KEY` | ⚙️ Project Settings → **API Keys** → **service_role** key (click *Reveal*; or a **Secret key** `sb_secret_…`). Keep it private — only GitHub gets it |
| `ADMIN_PHONE` | your number, e.g. `+994501234567` |
| `ADMIN_PASSWORD` | a strong password for the admin login (at least 8 characters) |

### 4. Set up the database and the admin
GitHub → **Actions** → **Deploy Supabase** (left list) → **Run workflow** → **Run workflow**.
Tick *demo* only if you want sample Baku restaurants with simple test passwords.
Wait for the green ✓ (2–4 minutes). You can run it again any time (e.g. after an update or a new admin password).

### 5. Build the apps
GitHub → **Actions** → **Android APKs** → **Run workflow** → when green, open the run → **Artifacts** → download
`halalgo-buyer-apk`, `halalgo-courier-apk`, `halalgo-seller-apk` → unzip → install on Android
(allow *Install unknown apps*). Re-run after changing secrets.

### 6. First test
1. **Biznes** app → log in with `ADMIN_PHONE` / `ADMIN_PASSWORD` → admin panel.
2. **Halal Go** → register → Profile → *Tərəfdaş ol* → send a test application.
3. Admin panel → **Müraciətlər → Hesab aç** → creates the seller login (share it with the *Göndər* button).
4. **Kuryer** app → register → admin panel → **İstifadəçilər → Təsdiqlə**.
5. **Biznes** app with the seller login → add menu and photos → switch the store **open**.
6. Courier goes online (allow location *all the time*), customer orders, seller accepts, courier takes it — watch the live map.

### 7. Optional: notifications when an app is fully closed (free)
Without this, notifications appear while an app is open or in the background (the courier app keeps running while
online). With this, they also arrive when Android has closed the app.
1. https://console.firebase.google.com → **Create a project** → name `halalgo-push` → Google Analytics **off** → Create.
   (Stay on the free Spark plan; only Cloud Messaging is used.)
2. On the project page click the **Android** icon → package name `az.halalgo.buyer` → **Register app** → skip the rest.
   Repeat **Add app → Android** for `az.halalgo.courier` and `az.halalgo.biznes`.
3. ⚙️ **Project settings** → **General** → under any of the Android apps click **google-services.json** to download it.
   Open the file in a text editor, copy everything → new GitHub secret `GOOGLE_SERVICES_JSON`.
4. ⚙️ **Project settings** → **Service accounts** → **Generate new private key** → open the downloaded file, copy everything
   → new GitHub secret `FCM_SERVICE_ACCOUNT`.
5. Run **Deploy Supabase** again, then **Android APKs** again, and install the new APKs.

---

## Local development (optional, needs Node 22, Docker, Android Studio)

```bash
npm install
cp .env.example .env                 # SUPABASE_URL + SUPABASE_ANON_KEY
cd apps/buyer && npx expo run:android
```
Backend test (starts a local Supabase in Docker, ~2 min): `npm test`.

Demo accounts (local test or *demo* deploy): buyer `+994501111111 / buyer123`, courier `+994502222222 / courier123`,
seller `+994553333330 / seller123` (local test admin: `+994500000000 / admin123`).
Promo code `XOSGELDIN` = 20 % off from 10 ₼ (once per customer).

## Changing things later
- **Brand name**: `BRAND` in `packages/shared/src/config.ts` + `name` in each `apps/*/app.config.js`; icons in `apps/*/assets/`.
- **Partner contacts**: `PARTNER_CONTACT` in `packages/shared/src/config.ts`.
- **Colours**: `packages/shared/src/theme.ts`.
- **Delivery fee formula**: `private.delivery_fee` in a new file in `supabase/migrations/` (the server's value is what is
  charged) and `deliveryFee` in `packages/shared/src/geo.ts` (what the app shows before ordering).
- **Map / route / search providers**: `packages/shared/src/maps.ts` and `components/map/`.
- **Database changes**: add a new numbered `.sql` file in `supabase/migrations/` (never edit an applied one), run *Deploy Supabase*.
