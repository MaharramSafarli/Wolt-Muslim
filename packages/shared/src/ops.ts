/**
 * All order and admin operations. Everything that matters runs on the server, inside the
 * database functions of supabase/migrations (prices, fees, totals, status changes,
 * notifications) — the app only asks. Each function takes the Supabase client first so the
 * same code is used by the apps and by the automated tests (supabase/tests).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { OpError, unwrap } from './errors';
import type { LatLng } from './geo';
import { route } from './maps';
import { fromRow, toRow } from './rows';
import type { Order, User, Vehicle, WithId } from './types';

export { OpError };
type Db = SupabaseClient;

/* ------------------------------------------------------------------ */
/* Generic table helpers (camelCase in, snake_case in the database)    */
/* ------------------------------------------------------------------ */

export async function insertRow(sb: Db, table: string, values: Record<string, unknown>): Promise<string> {
  const r = await sb.from(table).insert(toRow(values)).select('id').single();
  return (unwrap(r) as { id: string }).id;
}

/** Insert without reading the row back (for tables the user may not read, e.g. partner applications). */
export async function insertOnly(sb: Db, table: string, values: Record<string, unknown>) {
  unwrap(await sb.from(table).insert(toRow(values)));
}

export async function updateRow(sb: Db, table: string, id: string, patch: Record<string, unknown>, idColumn = 'id') {
  const r = await sb.from(table).update(toRow(patch)).eq(idColumn, id).select(idColumn);
  if (!unwrap(r)?.length) throw new OpError('Bu əməliyyata icazə yoxdur (vəziyyət dəyişmiş ola bilər). Yeniləyib yenidən cəhd edin.');
}

export async function deleteRows(sb: Db, table: string, match: Record<string, string>) {
  unwrap(await sb.from(table).delete().match(match));
}

export async function getRow<T>(sb: Db, table: string, id: string): Promise<WithId<T> | null> {
  const data = unwrap(await sb.from(table).select('*').eq('id', id).maybeSingle());
  return data ? fromRow<T>(data as Record<string, unknown>) : null;
}

/* ------------------------------------------------------------------ */
/* Promo codes                                                          */
/* ------------------------------------------------------------------ */

export async function checkPromo(sb: Db, code: string, subtotal: number): Promise<{ valid: true; code: string; discount: number } | { valid: false; message: string }> {
  if (!code.trim()) return { valid: false, message: 'Promo kod etibarlı deyil' };
  return unwrap(await sb.rpc('check_promo', { p_code: code, p_subtotal: subtotal }));
}

/* ------------------------------------------------------------------ */
/* Place order — the server reads prices from the menu and computes     */
/* the fee, discount and total itself.                                  */
/* ------------------------------------------------------------------ */

export interface PlaceOrderInput {
  storeId: string;
  items: { productId: string; quantity: number; note?: string }[];
  address: { street: string; details?: string | null; lat: number; lng: number };
  note?: string;
  promoCode?: string;
  /** store location, for the road route shown on the map (looked up if missing) */
  storeLocation?: LatLng;
}

export async function placeOrder(sb: Db, input: PlaceOrderInput): Promise<{ id: string; code: number }> {
  let from = input.storeLocation;
  if (!from) {
    const s = unwrap(await sb.from('stores').select('lat,lng').eq('id', input.storeId).maybeSingle()) as LatLng | null;
    if (!s) throw new OpError('Məkan tapılmadı');
    from = s;
  }
  const r = await route(from, input.address);
  return unwrap(
    await sb.rpc('place_order', {
      p_store_id: input.storeId,
      p_items: input.items.map((i) => ({ product_id: i.productId, quantity: i.quantity, note: i.note ?? null })),
      p_address: { street: input.address.street, details: input.address.details ?? null, lat: input.address.lat, lng: input.address.lng },
      p_note: input.note ?? null,
      p_promo_code: input.promoCode ?? null,
      p_travel_minutes: r.minutes,
      p_route: r.polyline,
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Status changes                                                       */
/* ------------------------------------------------------------------ */

export type OrderAction =
  | { action: 'accept'; prepMinutes: number }
  | { action: 'reject'; reason: string }
  | { action: 'ready' }
  | { action: 'claim' }
  | { action: 'pickedUp' }
  | { action: 'delivered' }
  | { action: 'cancel'; by: 'BUYER' | 'ADMIN'; reason?: string };

export async function orderAction(sb: Db, orderId: string, a: OrderAction) {
  const id = { p_order: orderId };
  const call = (fn: string, args: Record<string, unknown>) => sb.rpc(fn, args);
  switch (a.action) {
    case 'accept':
      return void unwrap(await call('seller_accept', { ...id, p_prep_minutes: a.prepMinutes }));
    case 'reject':
      return void unwrap(await call('seller_reject', { ...id, p_reason: a.reason }));
    case 'ready':
      return void unwrap(await call('seller_ready', id));
    case 'claim':
      return void unwrap(await call('courier_claim', id));
    case 'pickedUp':
      return void unwrap(await call('courier_picked_up', id));
    case 'delivered':
      return void unwrap(await call('courier_delivered', id));
    case 'cancel':
      return void unwrap(a.by === 'ADMIN' ? await call('admin_cancel_order', { ...id, p_reason: a.reason ?? null }) : await call('buyer_cancel', id));
  }
}

/* ------------------------------------------------------------------ */
/* Courier                                                              */
/* ------------------------------------------------------------------ */

export async function setCourierOnline(sb: Db, online: boolean, pos?: LatLng | null) {
  unwrap(await sb.rpc('courier_set_online', { p_online: online, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null }));
}

/** Live GPS → courier position + ETA on the active orders + "courier is close" notice (all on the server). */
export async function pushCourierLocation(sb: Db, pos: LatLng & { heading?: number | null }) {
  unwrap(await sb.rpc('courier_location', { p_lat: pos.lat, p_lng: pos.lng, p_heading: pos.heading ?? null }));
}

/** Couriers: is there already an active delivery? (one at a time — the server checks this too) */
export async function hasActiveDelivery(sb: Db, courierId: string) {
  const r = await sb.from('orders').select('id').eq('courier_id', courierId).in('status', ['PREPARING', 'READY', 'PICKED_UP']).limit(1);
  return (unwrap(r) ?? []).length > 0;
}

/* ------------------------------------------------------------------ */
/* Rating                                                               */
/* ------------------------------------------------------------------ */

export async function rateOrder(sb: Db, orderId: string, r: { storeRating: number; courierRating?: number; comment?: string }) {
  unwrap(await sb.rpc('rate_order', { p_order: orderId, p_store_rating: r.storeRating, p_courier_rating: r.courierRating ?? null, p_comment: r.comment ?? null }));
}

/* ------------------------------------------------------------------ */
/* Admin                                                                */
/* ------------------------------------------------------------------ */

export async function setUserStatus(sb: Db, uid: string, status: User['status']) {
  unwrap(await sb.rpc('admin_set_user_status', { p_user: uid, p_status: status }));
}

export interface NewStoreInput {
  applicationId?: string;
  ownerName: string;
  phone: string;
  /** empty → a random password is generated */
  password?: string;
  storeName: string;
  type: 'RESTAURANT' | 'STORE';
  tags: string[];
  address: string;
  lat: number;
  lng: number;
  /** not used any more: delivery prices come from the admin tariff */
  deliveryFee?: number;
  minOrder: number;
}

/**
 * Creates the seller's login + store. Runs in the `admin-create-seller` Edge Function
 * (creating someone else's login needs the server-side admin key); the admin stays logged in.
 */
export async function createSeller(sb: Db, input: NewStoreInput): Promise<{ storeId: string; phone: string; password: string | null }> {
  const { data, error } = await sb.functions.invoke('admin-create-seller', { body: input });
  if (error) {
    // the function answers errors as { error: "..." } in Azerbaijani
    const ctx = (error as { context?: Response }).context;
    let msg: string | undefined;
    try {
      msg = ctx ? ((await ctx.json()) as { error?: string }).error : undefined;
    } catch {}
    throw new OpError(msg ?? 'Server funksiyası işləmədi (admin-create-seller yerləşdirilib?)');
  }
  return data as { storeId: string; phone: string; password: string | null };
}

export type { Order, Vehicle };
