import { config } from './config';

function bakuMinutesNow(): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: config.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** Whether a store is open right now (manual switch + opening hours, overnight hours supported). */
export function isOpenNow(store: { isOpen: boolean; opensAt: string; closesAt: string }): boolean {
  if (!store.isOpen) return false;
  const now = bakuMinutesNow();
  const open = toMin(store.opensAt);
  const close = toMin(store.closesAt);
  if (open === close) return true; // 24h
  return open < close ? now >= open && now < close : now >= open || now < close;
}
