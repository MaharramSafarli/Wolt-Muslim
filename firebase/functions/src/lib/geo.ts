import { cfg } from './config';
import type { LatLng } from './types';

export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Rough travel time when no road route is available: straight line × 1.3 at courier speed. */
export const roughMinutes = (km: number) => Math.max(1, Math.ceil(((km * 1.3) / cfg.courierSpeedKmh) * 60));

export function deliveryFee(base: number, km: number): number {
  const extra = Math.max(0, km - cfg.feeIncludedKm) * cfg.feePerKm;
  return Math.round((base + extra) / 10) * 10;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

export function isOpenNow(s: { isOpen: boolean; opensAt: string; closesAt: string }, now = new Date()): boolean {
  if (!s.isOpen) return false;
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: cfg.timezone, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
  const cur = (Number(parts.find((p) => p.type === 'hour')?.value) % 24) * 60 + Number(parts.find((p) => p.type === 'minute')?.value);
  const open = toMin(s.opensAt);
  const close = toMin(s.closesAt);
  if (open === close) return true;
  return open < close ? cur >= open && cur < close : cur >= open || cur < close;
}

export const formatAzn = (q: number) => `${(q / 100).toFixed(2).replace('.', ',')} ₼`;
export const formatTime = (d: Date) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: cfg.timezone, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
