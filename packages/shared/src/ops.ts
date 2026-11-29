/**
 * All order and admin operations, done directly from the apps against Firestore
 * (free Spark plan — no Cloud Functions). firestore.rules enforces who may do what.
 * Every function takes the Firestore instance first so it can also be used by tests.
 */
import {
  Timestamp, collection, doc, getDoc, getDocs, limit, query, runTransaction, serverTimestamp, setDoc, updateDoc, where,
  writeBatch, type Firestore,
} from 'firebase/firestore';
import { computeEta, roughMinutes } from './eta';
import { azn, time } from './format';
import { deliveryFee, distanceKm, isOpenNow, type LatLng } from './geo';
import { route } from './maps';
import type { Order, OrderItem, Product, PromoCode, Store, User, Vehicle } from './types';

export class OpError extends Error {
  name = 'OpError';
}
const fail = (m: string): never => {
  throw new OpError(m);
};

/* ------------------------------------------------------------------ */
/* Notifications (stored in Firestore; the apps show them live)         */
/* ------------------------------------------------------------------ */

export async function notify(db: Firestore, userId: string, title: string, body: string, orderId?: string) {
  await setDoc(doc(collection(db, `users/${userId}/notifications`)), { title, body, orderId: orderId ?? null, read: false, createdAt: serverTimestamp() }).catch((e) =>
    console.warn('notify failed', e?.message),
  );
}

/* ------------------------------------------------------------------ */
/* Promo codes                                                          */
/* ------------------------------------------------------------------ */

export async function checkPromo(db: Firestore, code: string, subtotal: number): Promise<{ valid: true; code: string; discount: number } | { valid: false; message: string }> {
  const id = code.trim().toUpperCase();
  if (!id) return { valid: false, message: 'Promo kod etibarlı deyil' };
  const snap = await getDoc(doc(db, 'promoCodes', id)).catch(() => null);
  const p = snap?.data() as (PromoCode & { expiresAt?: Timestamp }) | undefined;
  if (!p || !p.isActive || (p.expiresAt && p.expiresAt.toDate() < new Date())) return { valid: false, message: 'Promo kod etibarlı deyil' };
  if (subtotal < (p.minSubtotal ?? 0)) return { valid: false, message: `Minimum sifariş ${azn(p.minSubtotal)}` };
  const discount = Math.min(subtotal, p.percentOff ? Math.round((subtotal * p.percentOff) / 100) : p.amountOff ?? 0);
  return { valid: true, code: id, discount };
}

/* ------------------------------------------------------------------ */
/* Place order                                                          */
/* ------------------------------------------------------------------ */

export interface PlaceOrderInput {
  storeId: string;
  items: { productId: string; quantity: number; note?: string }[];
  address: { street: string; details?: string; lat: number; lng: number };
  note?: string;
  promoCode?: string;
}

export async function placeOrder(db: Firestore, buyer: { id: string; name: string; phone: string }, input: PlaceOrderInput): Promise<{ id: string; code: number }> {
  const storeSnap = await getDoc(doc(db, 'stores', input.storeId));
  const store = storeSnap.data() as Store | undefined;
  if (!store || !store.isActive) fail('Məkan tapılmadı');
  if (!isOpenNow(store!)) fail('Məkan hazırda bağlıdır');
  const km = distanceKm(store!, input.address);
  if (km > store!.deliveryRadiusKm) fail('Bu ünvana çatdırılma yoxdur');

  // Current prices are read from the menu (the seller app also double-checks them).
  const items: OrderItem[] = [];
  for (const i of input.items) {
    const p = (await getDoc(doc(db, `stores/${input.storeId}/products/${i.productId}`))).data() as Product | undefined;
    if (!p) fail('Məhsul tapılmadı');
    if (!p!.isAvailable) fail(`"${p!.name}" hazırda mövcud deyil`);
    items.push({ productId: i.productId, name: p!.name, price: p!.price, quantity: i.quantity, note: i.note?.trim() || null });
  }
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  if (subtotal < store!.minOrder) fail(`Minimum sifariş məbləği ${azn(store!.minOrder)}`);

  let discount = 0;
  let promoCode: string | null = null;
  if (input.promoCode) {
    const promo = await checkPromo(db, input.promoCode, subtotal);
    if (!promo.valid) fail(promo.message);
    if (promo.valid) {
      discount = promo.discount;
      promoCode = promo.code;
    }
  }

  const fee = deliveryFee(store!.deliveryFee, km);
  const r = await route(store!, input.address);
  const orderRef = doc(collection(db, 'orders'));
  const base = {
    status: 'PLACED' as const,
    buyerId: buyer.id,
    buyer: { name: buyer.name, phone: buyer.phone },
    storeId: storeSnap.id,
    sellerId: store!.ownerId,
    store: { name: store!.name, address: store!.address, lat: store!.lat, lng: store!.lng, phone: store!.phone, logoUrl: store!.logoUrl },
    courierId: null,
    courier: null,
    courierLocation: null,
    items,
    subtotal,
    deliveryFee: fee,
    discount,
    total: subtotal + fee - discount,
    courierEarning: Math.max(150, fee),
    promoCode,
    paymentMethod: 'CASH' as const,
    address: { street: input.address.street, details: input.address.details?.trim() || null, lat: input.address.lat, lng: input.address.lng },
    note: input.note?.trim() || null,
    distanceKm: Math.round(km * 10) / 10,
    travelMinutes: r.minutes,
    route: r.polyline,
    prepMinutes: null,
    arrivingNotified: false,
    acceptedAt: null,
    readyAt: null,
    assignedAt: null,
    pickedUpAt: null,
    deliveredAt: null,
    cancelledAt: null,
    cancelReason: null,
    storeRating: null,
    courierRating: null,
    reviewComment: null,
  };
  const eta = computeEta({ ...base, estimatedDeliveryAt: null }, store!.avgPrepMinutes);

  const code = await runTransaction(db, async (tx) => {
    const counterRef = doc(db, 'counters', 'orders');
    const c = await tx.get(counterRef);
    const next = (c.get('next') as number | undefined) ?? 1001;
    tx.set(counterRef, { next: next + 1 });
    tx.set(orderRef, { ...base, code: next, placedAt: serverTimestamp(), estimatedDeliveryAt: eta ? Timestamp.fromDate(eta) : null });
    return next;
  });

  const count = items.reduce((n, i) => n + i.quantity, 0);
  await notify(db, store!.ownerId, `Yeni sifariş #${code}`, `${count} məhsul · ${azn(subtotal + fee - discount)}`, orderRef.id);
  return { id: orderRef.id, code };
}

/* ------------------------------------------------------------------ */
/* Status changes                                                       */
/* ------------------------------------------------------------------ */

export type OrderAction =
  | { action: 'accept'; prepMinutes: number }
  | { action: 'reject'; reason: string }
  | { action: 'ready' }
  | { action: 'claim'; courier: { id: string; name: string; phone: string; vehicle: Vehicle; lat?: number | null; lng?: number | null } }
  | { action: 'pickedUp' }
  | { action: 'delivered' }
  | { action: 'cancel'; by: 'BUYER' | 'ADMIN'; reason?: string };

const etaText = (d: Date | null) => (d ? ` Təxmini çatdırılma: ${time(d)}.` : '');

export async function orderAction(db: Firestore, orderId: string, a: OrderAction) {
  const ref = doc(db, 'orders', orderId);
  // Average prep time is only needed for the time estimate; ignore if the store can't be read.
  let avgPrep = 15;
  if (['accept', 'ready', 'claim', 'pickedUp'].includes(a.action)) {
    const storeId = (await getDoc(ref)).get('storeId') as string | undefined;
    if (storeId) avgPrep = ((await getDoc(doc(db, 'stores', storeId)).catch(() => null))?.get('avgPrepMinutes') as number | undefined) ?? 15;
  }
  const o = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.data() as Order | undefined;
    if (!cur) fail('Sifariş tapılmadı');
    const o = cur!;
    const now = Timestamp.now();
    let patch: Partial<Order> = {};
    switch (a.action) {
      case 'accept':
        if (o.status !== 'PLACED') fail('Sifariş artıq emal olunub');
        patch = { status: 'PREPARING', acceptedAt: now, prepMinutes: a.prepMinutes };
        break;
      case 'reject':
        if (o.status !== 'PLACED') fail('Sifariş artıq emal olunub');
        patch = { status: 'REJECTED', cancelledAt: now, cancelReason: a.reason.trim() };
        break;
      case 'ready':
        if (o.status !== 'PREPARING') fail('Sifariş hazırlanma mərhələsində deyil');
        patch = { status: 'READY', readyAt: now };
        break;
      case 'claim':
        if (o.courierId) fail('Bu sifarişi artıq başqa kuryer götürüb');
        if (o.status !== 'PREPARING' && o.status !== 'READY') fail('Sifariş mövcud deyil');
        patch = {
          courierId: a.courier.id,
          courier: { name: a.courier.name, phone: a.courier.phone, vehicle: a.courier.vehicle },
          assignedAt: now,
          courierLocation: a.courier.lat != null && a.courier.lng != null ? { lat: a.courier.lat, lng: a.courier.lng, heading: null, at: now } : null,
        };
        break;
      case 'pickedUp':
        if (o.status !== 'READY' && o.status !== 'PREPARING') fail('Sifarişi götürmək mümkün deyil');
        patch = { status: 'PICKED_UP', pickedUpAt: now, readyAt: o.readyAt ?? now };
        break;
      case 'delivered':
        if (o.status !== 'PICKED_UP') fail('Sifariş hələ götürülməyib');
        patch = { status: 'DELIVERED', deliveredAt: now, estimatedDeliveryAt: now };
        break;
      case 'cancel':
        if (a.by === 'BUYER' && o.status !== 'PLACED') fail('Sifariş qəbul edildikdən sonra ləğv etmək olmur');
        if (!['PLACED', 'PREPARING', 'READY', 'PICKED_UP'].includes(o.status)) fail('Sifariş aktiv deyil');
        patch = { status: 'CANCELLED', cancelledAt: now, cancelReason: a.reason || (a.by === 'BUYER' ? 'Müştəri tərəfindən ləğv edildi' : 'Admin tərəfindən ləğv edildi') };
        break;
    }
    const next = { ...o, ...patch } as Order;
    if (['accept', 'ready', 'claim', 'pickedUp'].includes(a.action)) {
      const eta = computeEta(next, avgPrep);
      patch.estimatedDeliveryAt = eta ? Timestamp.fromDate(eta) : null;
      next.estimatedDeliveryAt = patch.estimatedDeliveryAt;
    }
    tx.update(ref, patch as Record<string, unknown>);
    return next;
  });

  const eta = o.estimatedDeliveryAt?.toDate() ?? null;
  switch (a.action) {
    case 'accept':
      return notify(db, o.buyerId, 'Sifarişiniz qəbul edildi', `${o.store.name} sifarişinizi hazırlayır.${etaText(eta)}`, orderId);
    case 'reject':
      return notify(db, o.buyerId, 'Sifariş rədd edildi', `${o.store.name}: ${o.cancelReason}`, orderId);
    case 'ready':
      return o.courierId ? notify(db, o.courierId, `Sifariş #${o.code} hazırdır`, `${o.store.name} — götürə bilərsiniz`, orderId) : undefined;
    case 'claim':
      await notify(db, o.buyerId, 'Kuryer təyin edildi', `${o.courier?.name} sifarişinizi çatdıracaq.${etaText(eta)}`, orderId);
      return notify(db, o.sellerId, `Sifariş #${o.code}: kuryer təyin edildi`, `${o.courier?.name} gəlir`, orderId);
    case 'pickedUp': {
      const mins = eta ? Math.max(1, Math.round((eta.getTime() - Date.now()) / 60_000)) : null;
      return notify(db, o.buyerId, 'Kuryer yoldadır', `Sifarişiniz yoldadır${mins ? `, təxminən ${mins} dəq` : ''}.`, orderId);
    }
    case 'delivered':
      await notify(db, o.buyerId, 'Sifariş çatdırıldı', 'Nuş olsun! Sifarişi qiymətləndirməyi unutmayın.', orderId);
      return notify(db, o.sellerId, `Sifariş #${o.code} çatdırıldı`, azn(o.total), orderId);
    case 'cancel':
      await notify(db, o.sellerId, `Sifariş #${o.code} ləğv edildi`, o.cancelReason ?? '', orderId);
      if (o.courierId) await notify(db, o.courierId, `Sifariş #${o.code} ləğv edildi`, o.cancelReason ?? '', orderId);
      if (a.by === 'ADMIN') await notify(db, o.buyerId, 'Sifariş ləğv edildi', o.cancelReason ?? '', orderId);
  }
}

/* ------------------------------------------------------------------ */
/* Courier live location → active orders (ETA, "courier is close")      */
/* ------------------------------------------------------------------ */

export async function pushCourierLocation(db: Firestore, courierId: string, pos: LatLng & { heading?: number | null }, active: (Order & { id: string })[]) {
  await updateDoc(doc(db, 'couriers', courierId), { lat: pos.lat, lng: pos.lng, heading: pos.heading ?? null, lastSeenAt: serverTimestamp() });
  for (const o of active) {
    const eta = computeEta(o, 15, pos);
    const patch: Record<string, unknown> = {
      courierLocation: { lat: pos.lat, lng: pos.lng, heading: pos.heading ?? null, at: Timestamp.now() },
      estimatedDeliveryAt: eta ? Timestamp.fromDate(eta) : o.estimatedDeliveryAt,
    };
    const km = distanceKm(pos, o.address);
    const arriving = o.status === 'PICKED_UP' && !o.arrivingNotified && km <= 0.3;
    if (arriving) patch.arrivingNotified = true;
    await updateDoc(doc(db, 'orders', o.id), patch);
    if (arriving) await notify(db, o.buyerId, 'Kuryer yaxınlaşır', `Kuryer təxminən ${roughMinutes(km)} dəqiqəyə çatacaq.`, o.id);
  }
}

/* ------------------------------------------------------------------ */
/* Rating                                                               */
/* ------------------------------------------------------------------ */

export async function rateOrder(db: Firestore, orderId: string, r: { storeRating: number; courierRating?: number; comment?: string }) {
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'orders', orderId);
    const o = (await tx.get(ref)).data() as Order | undefined;
    if (!o) fail('Sifariş tapılmadı');
    if (o!.status !== 'DELIVERED') fail('Yalnız çatdırılmış sifarişi qiymətləndirmək olar');
    if (o!.storeRating) fail('Artıq qiymətləndirmisiniz');
    const storeRef = doc(db, 'stores', o!.storeId);
    const s = (await tx.get(storeRef)).data() as Store;
    const count = (s.ratingCount ?? 0) + 1;
    // 1–5 stars → stores show a 10-point score
    const rating = Math.round((((s.rating ?? 0) * (s.ratingCount ?? 0) + r.storeRating * 2) / count) * 10) / 10;
    tx.update(ref, { storeRating: r.storeRating, courierRating: r.courierRating ?? null, reviewComment: r.comment?.trim() || null });
    tx.update(storeRef, { rating, ratingCount: count });
  });
}

/* ------------------------------------------------------------------ */
/* Admin                                                                */
/* ------------------------------------------------------------------ */

export async function setUserStatus(db: Firestore, uid: string, status: User['status'], previous: User) {
  const b = writeBatch(db);
  b.update(doc(db, 'users', uid), { status });
  if (previous.role === 'COURIER' && status === 'BLOCKED') b.update(doc(db, 'couriers', uid), { isOnline: false });
  await b.commit();
  if (previous.role === 'COURIER' && previous.status === 'PENDING' && status === 'ACTIVE') {
    await notify(db, uid, 'Hesabınız təsdiqləndi', 'İndi onlayn olub sifariş qəbul edə bilərsiniz.');
  }
}

export interface NewStoreInput {
  applicationId?: string;
  storeName: string;
  type: 'RESTAURANT' | 'STORE';
  tags: string[];
  address: string;
  lat: number;
  lng: number;
  phone: string;
  deliveryFee: number;
  minOrder: number;
}

/** Writes the seller profile + store after the login account was created (see createSellerAccount in admin.ts). */
export async function createSellerStore(db: Firestore, sellerUid: string, ownerName: string, s: NewStoreInput, isNewUser: boolean) {
  const b = writeBatch(db);
  if (isNewUser) b.set(doc(db, 'users', sellerUid), { name: ownerName, phone: s.phone, role: 'SELLER', status: 'ACTIVE', createdAt: serverTimestamp() });
  const storeRef = doc(collection(db, 'stores'));
  b.set(storeRef, {
    ownerId: sellerUid,
    name: s.storeName,
    description: '',
    type: s.type,
    tags: s.tags,
    logoUrl: null,
    coverUrl: null,
    phone: s.phone,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    deliveryFee: s.deliveryFee,
    minOrder: s.minOrder,
    avgPrepMinutes: 15,
    deliveryRadiusKm: 8,
    opensAt: '09:00',
    closesAt: '23:00',
    isOpen: false,
    isActive: true,
    rating: 0,
    ratingCount: 0,
    createdAt: serverTimestamp(),
  });
  if (s.applicationId) b.update(doc(db, 'partnerApplications', s.applicationId), { status: 'APPROVED', updatedAt: serverTimestamp() });
  await b.commit();
  return storeRef.id;
}

/** Couriers: is there already an active delivery? (one at a time) */
export async function hasActiveDelivery(db: Firestore, courierId: string) {
  const s = await getDocs(query(collection(db, 'orders'), where('courierId', '==', courierId), where('status', 'in', ['PREPARING', 'READY', 'PICKED_UP']), limit(1)));
  return !s.empty;
}
