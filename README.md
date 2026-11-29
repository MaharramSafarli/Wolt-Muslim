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
| Login + database + live updates | Firebase **Spark** plan (Authentication + Firestore) | free, no card |
| Server logic | none — the apps write to Firestore and **`firebase/firestore.rules`** decides who may do what | free |
| Maps | OpenStreetMap (Leaflet) | free, no key |
| Road routes & times | OSRM public server | free, no key |
| Address search / street names | Photon + Nominatim (OpenStreetMap) | free, no key |
| Store & food photos (optional) | Cloudinary free account | free, no card |
| Building the APKs | GitHub Actions | free |

Free-tier limits that matter: Firestore 50 000 reads / 20 000 writes per day (enough for a city launch),
public OSM/OSRM servers are for light use. When the business grows, these can be swapped
(Firebase Blaze + Cloud Functions, Google Maps, push server) without rewriting the apps.

**Notifications:** shown live in the apps, and as phone notifications while an app is running in the background.
The courier app keeps running while online (it shows "Onlaynsınız"). There is no push server in the free setup,
so a notification can't wake an app that Android has fully closed — keep the Biznes app open at the restaurant.

## Repository layout

```
apps/buyer        Customer app
apps/courier      Courier app (+ background GPS)
apps/seller       Seller + admin app
packages/shared   Code used by all apps: login, UI kit, map, order operations (src/ops.ts)
firebase/
  firestore.rules     security rules — the "server" of the free setup
  scripts/seed.ts     creates the admin (+ demo data)
  scripts/e2e.ts      order flow + 20 cheating attempts, run on the emulators
.github/workflows/
  android.yml         builds the 3 APKs
  checks.yml          type checks + rules/order-flow test
  firebase-deploy.yml publishes the rules and creates the admin (run manually)
```

---

## Setup — everything in the browser, no card

### 1. Firebase project (free Spark plan)
1. https://console.firebase.google.com → **Create a project** (name e.g. `halalgo`). Google Analytics: off. Do **not** upgrade the plan.
2. **Build → Authentication → Get started → Email/Password → Enable → Save.**
3. **Build → Firestore Database → Create database** → location **eur3 (Europe)** → *Start in production mode*.
4. ⚙️ **Project settings → General → Your apps → `</>` (Web)** → name `halalgo` → Register → copy the 6 values
   `apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId`.
5. ⚙️ **Project settings → Service accounts → Generate new private key** (a JSON file — keep it private).
6. https://console.cloud.google.com/iam-admin/iam (same project) → row `firebase-adminsdk-…` → ✏️ → **Add role → Owner** → Save.
   (Lets the GitHub workflow publish the rules. Free.)

### 2. GitHub secrets
Repository → **Settings → Secrets and variables → Actions → New repository secret**:

| Name | Value |
|---|---|
| `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID` | from step 1.4 |
| `FIREBASE_SERVICE_ACCOUNT` | the whole content of the JSON file from step 1.5 |
| `ADMIN_PHONE` | your number, e.g. `+994501234567` |
| `ADMIN_PASSWORD` | a strong password for the admin login |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET` | optional, see step 5 |

### 3. Publish the rules and create the admin
**Actions → Deploy Firebase → Run workflow** (tick *demo* only to get sample Baku restaurants with simple test passwords).

### 4. Build the apps
**Actions → Android APKs → Run workflow** → when green, open the run → **Artifacts** → download
`halalgo-buyer-apk`, `halalgo-courier-apk`, `halalgo-seller-apk` → unzip → install on Android
(allow *Install unknown apps*). Re-run after changing secrets.

### 5. Optional: photos (Cloudinary, free)
1. Sign up at https://cloudinary.com (free plan, no card). Your **Cloud name** is on the dashboard.
2. **Settings → Upload → Upload presets → Add upload preset** → *Signing mode: Unsigned* → Save → copy the preset name.
3. Add secrets `CLOUDINARY_CLOUD_NAME` and `CLOUDINARY_UPLOAD_PRESET`, re-run *Android APKs*.
Without this, stores and dishes show colourful emoji placeholders.

### 6. First test
1. **Biznes** app → log in with `ADMIN_PHONE` / `ADMIN_PASSWORD` → admin panel.
2. **Halal Go** → register → Profile → *Tərəfdaş ol* → send a test application.
3. Admin panel → **Müraciətlər → Hesab aç** → creates the seller login (share it with the *Göndər* button).
4. **Kuryer** app → register → admin panel → **İstifadəçilər → Təsdiqlə**.
5. **Biznes** app with the seller login → add menu → switch the store **open**.
6. Courier goes online (allow location *all the time*), customer orders, seller accepts, courier takes it — watch the live map.

---

## Local development (optional, needs Node 22 + Android Studio)

```bash
npm install
cp .env.example .env                 # fill in the Firebase values
cd apps/buyer && npx expo run:android
```
Backend tests on the emulators: `cd firebase && npm install && npm test` (needs Java 21).

Demo accounts (emulator or *demo* deploy): admin `+994500000000 / admin123` (emulator only),
buyer `+994501111111 / buyer123`, courier `+994502222222 / courier123`, seller `+994553333330 / seller123`.
Promo code `XOSGELDIN` = 20 % off from 10 ₼.

## Changing things later
- **Brand name**: `BRAND` in `packages/shared/src/config.ts` + `name` in each `apps/*/app.config.js`; icons in `apps/*/assets/`.
- **Partner contacts**: `PARTNER_CONTACT` in `packages/shared/src/config.ts`.
- **Colours**: `packages/shared/src/theme.ts`.
- **Delivery fee formula**: `deliveryFee` in `packages/shared/src/geo.ts`.
- **Map / route / search providers**: `packages/shared/src/maps.ts` and `components/map/`.
