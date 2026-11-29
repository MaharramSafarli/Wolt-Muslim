import type { OrderStatus, Vehicle } from './types';

type TimeLike = Date | string | number | null | undefined;
export const toDate = (t: TimeLike): Date | null => {
  if (t == null || t === '') return null;
  const d = t instanceof Date ? t : new Date(t);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** 2540 -> "25,40 ₼" */
export const azn = (q: number) => `${(q / 100).toFixed(2).replace('.', ',')} ₼`;
export const parseAzn = (s: string) => Math.round(parseFloat(s.replace(',', '.')) * 100);
export const aznInput = (q: number) => (q / 100).toFixed(2).replace('.', ',');

export const time = (t: TimeLike) => {
  const d = toDate(t);
  return d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';
};

const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'];
export const dateTime = (t: TimeLike) => {
  const d = toDate(t);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}, ${time(d)}` : '';
};

export const minutesUntil = (t: TimeLike) => {
  const d = toDate(t);
  return d ? Math.max(1, Math.round((d.getTime() - Date.now()) / 60_000)) : null;
};

export const hoursText = (opensAt: string, closesAt: string) => (opensAt === closesAt ? '24 saat açıq' : `${opensAt}–${closesAt}`);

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

export const ACTIVE_STATUSES: OrderStatus[] = ['PLACED', 'PREPARING', 'READY', 'PICKED_UP'];
export const isActiveStatus = (s: OrderStatus) => ACTIVE_STATUSES.includes(s);

export const vehicleLabel: Record<Vehicle, string> = { BICYCLE: 'Velosiped', SCOOTER: 'Moped', CAR: 'Avtomobil', FOOT: 'Piyada' };
export const vehicleEmoji: Record<Vehicle, string> = { BICYCLE: '🚲', SCOOTER: '🛵', CAR: '🚗', FOOT: '🚶' };

const TAG_EMOJI: Record<string, string> = {
  Kabab: '🍢', Burger: '🍔', 'Fast food': '🍟', Pizza: '🍕', İtalyan: '🍝', 'Azərbaycan mətbəxi': '🍲', 'Səhər yeməyi': '🥞',
  Market: '🛒', Ərzaq: '🥫', Çörəkxana: '🥐', Desert: '🍰', Döner: '🌯', Suşi: '🍣', Kofe: '☕', Aptek: '💊', Meyvə: '🍎',
};
export const tagEmoji = (tag?: string) => (tag && TAG_EMOJI[tag]) || '🍽️';

const PALETTE = ['#FDE7D9', '#E3F2FD', '#E8F5E9', '#FFF3E0', '#F3E5F5', '#E0F7FA', '#FFF8E1', '#FCE4EC'];
export const placeholderColor = (seed: string) => {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
};

/** Azerbaijani mobile numbers, normalised to +994XXXXXXXXX. */
export const normalizePhone = (s: string) => {
  const t = s.replace(/[\s\-()]/g, '');
  return t.startsWith('+') ? t : t.startsWith('994') ? `+${t}` : t.startsWith('0') ? `+994${t.slice(1)}` : `+994${t}`;
};
export const isValidPhone = (s: string) => /^\+994\d{9}$/.test(normalizePhone(s));
/** Login e-mail behind a phone + password login (no SMS provider needed). */
export const phoneToEmail = (phone: string) => `${normalizePhone(phone).slice(1)}@phone.halalgo.app`;

export function randomPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
