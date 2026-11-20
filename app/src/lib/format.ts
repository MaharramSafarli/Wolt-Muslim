import type { OrderStatus, Vehicle } from './types';

/** 2540 -> "25,40 ₼" */
export const azn = (q: number) => `${(q / 100).toFixed(2).replace('.', ',')} ₼`;

/** "12,5" -> 1250 */
export const parseAzn = (s: string) => Math.round(parseFloat(s.replace(',', '.')) * 100);
export const aznInput = (q: number) => (q / 100).toFixed(2).replace('.', ',');

export const time = (iso: string | Date) => {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'];
export const dateTime = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${time(d)}`;
};

export const minutesUntil = (iso: string | null) =>
  iso ? Math.max(1, Math.round((new Date(iso).getTime() - Date.now()) / 60_000)) : null;

export const statusLabel: Record<OrderStatus, string> = {
  PLACED: 'Təsdiq gözləyir',
  PREPARING: 'Hazırlanır',
  READY: 'Hazırdır',
  PICKED_UP: 'Yoldadır',
  DELIVERED: 'Çatdırıldı',
  CANCELLED: 'Ləğv edildi',
  REJECTED: 'Rədd edildi',
};

export const statusTone: Record<OrderStatus, 'info' | 'warning' | 'success' | 'danger' | 'neutral'> = {
  PLACED: 'warning',
  PREPARING: 'info',
  READY: 'info',
  PICKED_UP: 'info',
  DELIVERED: 'success',
  CANCELLED: 'danger',
  REJECTED: 'danger',
};

export const vehicleLabel: Record<Vehicle, string> = {
  BICYCLE: 'Velosiped',
  SCOOTER: 'Moped',
  CAR: 'Avtomobil',
  FOOT: 'Piyada',
};

export const vehicleEmoji: Record<Vehicle, string> = { BICYCLE: '🚲', SCOOTER: '🛵', CAR: '🚗', FOOT: '🚶' };

export const isActiveStatus = (s: OrderStatus) => ['PLACED', 'PREPARING', 'READY', 'PICKED_UP'].includes(s);

const TAG_EMOJI: Record<string, string> = {
  Kabab: '🍢',
  Burger: '🍔',
  'Fast food': '🍟',
  Pizza: '🍕',
  İtalyan: '🍝',
  'Azərbaycan mətbəxi': '🍲',
  'Səhər yeməyi': '🥞',
  Market: '🛒',
  Ərzaq: '🥫',
  Çörəkxana: '🥐',
  Desert: '🍰',
  Döner: '🌯',
  Suşi: '🍣',
  Kofe: '☕',
  Aptek: '💊',
  Meyvə: '🍎',
};
export const tagEmoji = (tag?: string) => (tag && TAG_EMOJI[tag]) || '🍽️';

/** Deterministic pastel background for image placeholders. */
const PALETTE = ['#FDE7D9', '#E3F2FD', '#E8F5E9', '#FFF3E0', '#F3E5F5', '#E0F7FA', '#FFF8E1', '#FCE4EC'];
export const placeholderColor = (seed: string) => {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
};

/** "09:00"–"23:00" or "24 saat açıq" */
export const hoursText = (opensAt: string, closesAt: string) => (opensAt === closesAt ? '24 saat açıq' : `${opensAt}–${closesAt}`);
