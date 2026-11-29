/**
 * The database uses snake_case columns; the apps use camelCase objects (as before with Firestore).
 * These helpers convert between the two, turn `*_at` timestamps into Date objects and build
 * `courierLocation` for orders.
 */
const camel = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const snake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

// only real timestamps ("2026-11-29T18:20:00+00:00"), not e.g. opens_at = "09:00"
const isTimestamp = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(v);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function fromRow<T = any>(row: Record<string, unknown>): T & { id: string } {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[camel(k)] = k.endsWith('_at') && isTimestamp(v) ? new Date(v as string) : v;
  if ('courier_lat' in row) {
    out.courierLocation =
      row.courier_lat != null && row.courier_lng != null
        ? { lat: row.courier_lat, lng: row.courier_lng, heading: row.courier_heading ?? null, at: row.courier_at ? new Date(row.courier_at as string) : new Date() }
        : null;
  }
  return out as T & { id: string };
}

export function toRow(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[snake(k)] = v instanceof Date ? v.toISOString() : v;
  return out;
}
