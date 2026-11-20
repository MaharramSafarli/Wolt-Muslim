import { config } from './config';

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Straight-line distance × 1.3 approximates real street distance. */
export function travelMinutes(km: number): number {
  return Math.ceil(((km * 1.3) / config.courierSpeedKmh) * 60);
}

export function deliveryFee(baseFee: number, km: number): number {
  const extra = Math.max(0, km - config.feeIncludedKm) * config.feePerKm;
  return Math.round((baseFee + extra) / 10) * 10;
}

/** Estimated total minutes shown on store cards before ordering ("20–30 dəq"). */
export function estimateRange(prepMin: number, km: number): [number, number] {
  const base = prepMin + travelMinutes(km) + config.pickupBufferMin;
  const low = Math.max(10, Math.round(base / 5) * 5);
  return [low, low + 10];
}
