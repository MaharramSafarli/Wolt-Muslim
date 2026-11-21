# Halal Go — delivery platform (working name)

Food and grocery delivery for Azerbaijan: Azerbaijani UI, AZN, cash payment, Google Maps, Firebase backend.
**Three separate Android apps** share one codebase:

| App | Package | Who | Sign-up |
|---|---|---|---|
| **Halal Go** | `az.halalgo.buyer` | Customers | Self sign-up (phone + password) |
| **Halal Go Kuryer** | `az.halalgo.courier` | Couriers | Self sign-up → **admin approves** |
| **Halal Go Biznes** | `az.halalgo.biznes` | Restaurants & shops, **and the admin** | **No sign-up.** Businesses use "Tərəfdaş ol" (form / WhatsApp / call); the admin creates their account |

The admin logs into the **Biznes** app with the admin account and gets the admin panel
(partner requests, create sellers, approve couriers, stores, users, promo codes, all orders).

## Repository layout

```
apps/buyer     Customer app       (Expo / React Native)
apps/courier   Courier app        (+ background GPS)
apps/seller    Seller + admin app
packages/shared  Code used by all apps: Firebase connection, login, UI kit, Google map, order screens
firebase/        Backend
  firestore.rules         who can read/write what
  functions/src/          Cloud Functions: place order, order status changes, notifications,
                          live courier location → ETA, Google Routes/Places/Geocoding, admin actions
  scripts/seed.ts         creates the admin (+ demo data)
  scripts/e2e.ts          full order-flow test against the emulators
.github/workflows/
  android.yml             builds the 3 APKs on every push
  checks.yml              type checks + backend test
  firebase-deploy.yml     deploys the backend (run manually)
```

## How an order works

```
Buyer places order (Cloud Function checks prices) ─► seller notified
Seller accepts + prep time ─► buyer notified with ETA; nearest 5 online couriers notified
Courier taps "Sifarişi götür" (first one wins) ─► buyer notified
Seller marks ready ─► courier notified
Courier picks up ─► buyer notified "Kuryer yoldadır"
   courier GPS every ~5 s (also with the screen off) ─► buyer sees the courier move, ETA updates
   within 300 m ─► "Kuryer yaxınlaşır"
Courier delivers, takes cash ─► buyer asked to rate
```

ETA uses Google's road travel time (Routes API) from store to customer, adjusted live by the courier's position.
Delivery fee = store base fee + 0,50 ₼ per km after 2 km.

---

## Setup (one time)

### 1. Firebase project
1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project**.
2. Upgrade to the **Blaze** (pay-as-you-go) plan — required for Cloud Functions. The free monthly quota covers a small launch.
3. **Build → Authentication → Sign-in method → enable Email/Password** (the apps turn phone numbers into logins behind the scenes).
4. **Build → Firestore Database → Create** — location **`eur3 (Europe)`** (must be eur3: the functions run in europe-west1).
5. **Build → Storage → Get started** (store and product photos).
6. **Project settings → Your apps → Add app → Web** → copy the config values (apiKey, authDomain, …).
7. **Project settings → Your apps → Add app → Android** three times with the package names
   `az.halalgo.buyer`, `az.halalgo.courier`, `az.halalgo.biznes`, then download **google-services.json**
   (one file contains all three). This enables push notifications.

### 2. Google Maps
In [console.cloud.google.com](https://console.cloud.google.com) (same project as Firebase):
1. **APIs & Services → Enable**: Maps SDK for Android, Routes API, Geocoding API, Places API (New).
2. **Credentials → Create API key** → restrict to *Android apps* + *Maps SDK for Android* → this is `GOOGLE_MAPS_ANDROID_KEY`.
3. **Create a second API key** → restrict to *Routes API, Geocoding API, Places API (New)* → this is the server key:
   ```bash
   cd firebase && npx firebase functions:secrets:set GOOGLE_MAPS_SERVER_KEY --project YOUR_PROJECT_ID
   ```

### 3. Deploy the backend (from GitHub, nothing to install)
1. Firebase console → ⚙️ Project settings → **Service accounts** → *Generate new private key* (downloads a JSON file).
2. Google Cloud console → **IAM** → find `firebase-adminsdk-…@…` → ✏️ → add role **Owner**
   (needed to deploy functions; keep that JSON file private).
3. GitHub → Settings → Secrets and variables → Actions → add:
   `FIREBASE_SERVICE_ACCOUNT` (whole JSON file content), `FIREBASE_PROJECT_ID`, `GOOGLE_MAPS_SERVER_KEY`,
   `ADMIN_PHONE` (your number), `ADMIN_PASSWORD` (strong password).
4. GitHub → **Actions → Deploy Firebase → Run workflow** (tick "demo" only if you want sample restaurants with
   test passwords). The very first deploy sometimes fails while Google enables services — wait 5 minutes and run it again.

### 4. Build the Android apps (APK)
In GitHub → **Settings → Secrets and variables → Actions**, add:

| Secret | Value |
|---|---|
| `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID` | from step 1.6 |
| `GOOGLE_MAPS_ANDROID_KEY` | from step 2.2 |
| `GOOGLE_SERVICES_JSON` | the whole content of google-services.json |

Every push then builds three APKs: **Actions → Android APKs → latest run → Artifacts**
(`halalgo-buyer-apk`, `halalgo-courier-apk`, `halalgo-seller-apk`). Unzip and install on a phone
(allow "install unknown apps"). Re-run the workflow after changing secrets.

> These APKs are signed with a debug key — fine for testing and sharing. For Google Play, create an upload key and
> build an `.aab` (`./gradlew bundleRelease`) or use EAS Build; Play also asks for a background-location
> declaration for the courier app.

---

## Local development

```bash
npm install                       # installs all apps + shared package
cp .env.example .env              # fill in Firebase + Maps values

# Backend on your computer (no Firebase project needed):
cd firebase && npm install && npm install --prefix functions && npm run build --prefix functions
npx firebase emulators:start --project demo-halalgo     # in another terminal: npx tsx scripts/seed.ts
#   then set FIREBASE_EMULATOR_HOST=<your computer's LAN IP> in .env

# Run an app on an Android phone/emulator (needs Android Studio):
cd apps/buyer && npx expo run:android
```

Tests: `cd firebase && npm test` (rules + full order flow on the emulators) · `npm run typecheck` (all apps).

Demo accounts (emulator or `seed.ts --demo`):

| Role | Phone | Password |
|---|---|---|
| Admin | +994 50 000 00 00 | admin123 (emulator only) |
| Buyer | +994 50 111 11 11 | buyer123 |
| Courier | +994 50 222 22 22 | courier123 |
| Seller (Nəfis Kabab) | +994 55 333 33 30 | seller123 |

Promo code `XOSGELDIN` = 20 % off from 10 ₼.

## Changing things later
- **Brand name**: `BRAND` in `packages/shared/src/config.ts` and `name` in each `apps/*/app.config.js`. Icons: `apps/*/assets/`.
- **Partner contacts** (WhatsApp/phone/email): `PARTNER_CONTACT` in `packages/shared/src/config.ts`.
- **Colours**: `packages/shared/src/theme.ts`.
- **Delivery fee / courier pay / search radius**: `firebase/functions/src/lib/config.ts` (and the matching fee formula in `packages/shared/src/geo.ts` for display).
- **Card payments**: currently cash only (`paymentMethod: 'CASH'`); add a payment provider in `placeOrder` when ready.
