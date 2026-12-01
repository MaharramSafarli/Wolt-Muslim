import type { Store, WithId } from './types';

export interface LatLng {
  lat: number;
  lng: number;
}

export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const roughMinutes = (km: number) => Math.ceil(((km * 1.3) / 18) * 60);

/** Delivery prices set by the admin (table delivery_settings). Amounts in qəpik. */
export interface DeliveryTariff {
  baseFee: number;
  includedKm: number;
  perKmFee: number;
  maxFee: number;
  maxDistanceKm: number;
  courierBase: number;
  courierPerKm: number;
}
/** Used until the real tariff has loaded (same as the database defaults). */
export const DEFAULT_TARIFF: DeliveryTariff = { baseFee: 150, includedKm: 2, perKmFee: 50, maxFee: 1000, maxDistanceKm: 10, courierBase: 150, courierPerKm: 40 };

const round10 = (q: number) => Math.round(q / 10) * 10;
/** Same formulas as the server (private.delivery_fee / private.courier_pay). */
export const deliveryFee = (t: DeliveryTariff, km: number) => round10(Math.min(t.maxFee, t.baseFee + Math.max(0, km - t.includedKm) * t.perKmFee));
export const courierPay = (t: DeliveryTariff, km: number) => round10(t.courierBase + km * t.courierPerKm);

export function etaRange(prepMin: number, km: number): [number, number] {
  const low = Math.max(10, Math.round((prepMin + roughMinutes(km) + 3) / 5) * 5);
  return [low, low + 10];
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** Opening hours are Baku time (UTC+4, no DST). */
export function isOpenNow(s: Pick<Store, 'isOpen' | 'opensAt' | 'closesAt'>): boolean {
  if (!s.isOpen) return false;
  const now = new Date();
  const cur = ((now.getUTCHours() + 4) % 24) * 60 + now.getUTCMinutes();
  const open = toMin(s.opensAt);
  const close = toMin(s.closesAt);
  if (open === close) return true;
  return open < close ? cur >= open && cur < close : cur >= open || cur < close;
}

export type StoreCardData = WithId<Store> & {
  distanceKm: number;
  fee: number;
  eta: [number, number];
  openNow: boolean;
  delivers: boolean;
};

export function storeCard(s: WithId<Store>, at: LatLng, t: DeliveryTariff = DEFAULT_TARIFF): StoreCardData {
  const km = distanceKm(at, s);
  return {
    ...s,
    distanceKm: Math.round(km * 10) / 10,
    fee: deliveryFee(t, km),
    eta: etaRange(s.avgPrepMinutes, km),
    openNow: isOpenNow(s),
    delivers: km <= Math.min(s.deliveryRadiusKm, t.maxDistanceKm),
  };
}

/** Decodes a Google encoded polyline (Routes API) into coordinates. */
export function decodePolyline(encoded: string): { latitude: number; longitude: number }[] {
  const points: { latitude: number; longitude: number }[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    for (const which of [0, 1]) {
      let shift = 0;
      let result = 0;
      let b: number;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += delta;
      else lng += delta;
    }
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}
