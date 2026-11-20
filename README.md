# Halal Go — food & grocery delivery (working name)

A delivery platform for Azerbaijan (Azerbaijani UI, AZN, cash payments) with one app
for four kinds of users. After login, the app opens a different structure per role:

| Role | Signs up how | What they get |
|---|---|---|
| **Buyer** | Self sign-up in the app | Discover restaurants & stores, cart, checkout, live order tracking |
| **Courier** | Self sign-up → **admin approves** | Online switch, live GPS, delivery offers, navigation, earnings |
| **Seller** | **Cannot sign up.** Fills "Tərəfdaş ol" (Become a partner) form / WhatsApp / call → admin creates the account | Live orders board, menu & photos, store settings, stats |
| **Admin** | Created in the database | Partner requests, create sellers, approve couriers, stores, users, all orders, promo codes |

## Repository layout

```
backend/   Node.js + TypeScript API (Express, Prisma, PostgreSQL, Socket.IO)
  prisma/schema.prisma   database tables
  prisma/seed.ts         demo data (Baku restaurants, one user per role)
  src/routes/            REST endpoints per role
  src/services/          order lifecycle, courier dispatch, ETA, realtime, notifications
  scripts/e2e.ts         end-to-end test of the full order flow
app/       Expo (React Native) app — iOS, Android and web from one codebase
  src/app/               screens (Expo Router): login, buyer/, courier/, seller/, admin/, order/[id]
  src/components/        UI kit, map, order widgets
  src/config.ts          app name, contact numbers, API URL, map provider
  src/theme.ts           colours, fonts, spacing
```

## How an order flows

```
Buyer places order ──► PLACED ── seller notified (sound/vibration + push)
Seller accepts + sets prep time ──► PREPARING ── buyer notified with ETA
   └─► system offers the order to the nearest free online courier (30 s to accept, then next courier)
Courier accepts ── buyer notified ("Kuryer təyin edildi")
Seller marks ready ──► READY ── courier notified
Courier picks up ──► PICKED_UP ── buyer notified ("Kuryer yoldadır")
   └─► courier GPS streams every ~4 s; buyer sees the courier move on the map and the ETA update
   └─► within 300 m: buyer notified ("Kuryer yaxınlaşır")
Courier delivers, takes cash ──► DELIVERED ── buyer asked to rate
```

ETA = prep time + courier travel to store + travel to buyer (recomputed live from the courier's position).
Delivery fee = store base fee + 0,50 ₼ per km after 2 km. Courier earning = delivery fee (min 1,50 ₼).

## Running locally

Requirements: Node 20+, PostgreSQL 16 (or Docker).

```bash
# 1. Database
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env          # set JWT_SECRET for anything beyond local dev
npm install
npx prisma migrate deploy
npm run db:seed               # demo data
npm run dev                   # API on http://localhost:4000
npm run e2e                   # optional: tests the whole order flow (API must be running)

# 3. App (new terminal)
cd app
npm install
npm run web                   # opens in the browser
npm start                     # then scan the QR code with Expo Go on your phone
```

On a phone, the app reaches the API on the same computer automatically (same Wi-Fi).
To point it elsewhere: `EXPO_PUBLIC_API_URL=https://api.example.az npm start`.

### Demo accounts (after `npm run db:seed`)

| Role | Phone | Password |
|---|---|---|
| Admin | +994 50 000 00 00 | admin123 |
| Buyer | +994 50 111 11 11 | buyer123 |
| Courier (approved) | +994 50 222 22 22 | courier123 |
| Courier (waiting approval) | +994 50 222 22 23 | courier123 |
| Seller — Nəfis Kabab | +994 55 333 33 30 | seller123 |
| Other sellers | +994 55 333 33 31 … 35 | seller123 |

Promo code: `XOSGELDIN` (20 % off orders from 10 ₼).

## Things to change later

- **App name**: `APP_NAME` in `app/src/config.ts` and `name` in `app/app.json`. Replace `app/assets/` icons.
- **Partner contact numbers**: `PARTNER_CONTACT` in `app/src/config.ts`.
- **Colours**: `app/src/theme.ts`.
- **Maps → Google**: all screens use `AppMap` from `app/src/components/map`. Add a Google
  implementation there (e.g. `react-native-maps` with `PROVIDER_GOOGLE` on mobile, Google Maps JS on web),
  export it from `map/index.ts`, and set `MAP_PROVIDER = 'google'`. Address lookup is in `app/src/lib/geo.ts`
  (`reverseGeocode`) — swap Nominatim for the Google Geocoding API. No screen code changes.
- **Map tiles in production**: the public OpenStreetMap tile server is for light use only; set
  `EXPO_PUBLIC_TILE_URL` to a tile provider (MapTiler, Stadia, Carto…) before launch.
- **Card payments**: `PaymentMethod` enum in the schema has only `CASH`; add a provider (e.g. a local
  bank's e-commerce gateway) when ready.

## Before going live

- **Push notifications on phones** need an Expo project: run `npx eas-cli init` in `app/` (adds the
  project ID), then build with EAS. In-app notifications work without it.
- **Background GPS for couriers** (tracking with the screen off) needs a development build and
  `expo-task-manager`; the current version tracks while the courier app is open.
- **SMS login codes** instead of passwords need an SMS provider.
- **Image uploads** are stored on the API server's disk (`backend/uploads`); move to S3/Cloudinary for production.
- Set a strong `JWT_SECRET`, run the API behind HTTPS, and use `npx prisma migrate deploy` on the server.
