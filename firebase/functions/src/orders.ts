import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { GOOGLE_MAPS_SERVER_KEY, REGION, cfg } from './lib/config';
import { FieldValue, Timestamp, db } from './lib/db';
import { computeEta } from './lib/eta';
import { bad, denied, invalid, notFound, requireUser } from './lib/errors';
import { deliveryFee, distanceKm, formatAzn, formatTime, isOpenNow } from './lib/geo';
import { route } from './lib/google';
import { notify } from './lib/notify';
import type { CourierDoc, OrderDoc, ProductDoc, StoreDoc } from './lib/types';

const opts = { region: REGION, secrets: [GOOGLE_MAPS_SERVER_KEY] };

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw invalid(`${r.error.issues[0].path.join('.')}: ${r.error.issues[0].message}`);
  return r.data;
}

export async function checkPromo(code: string, subtotal: number) {
  const snap = await db.doc(`promoCodes/${code.trim().toUpperCase()}`).get();
  const p = snap.data();
  if (!p || !p.isActive || (p.expiresAt && p.expiresAt.toDate() < new Date())) return { valid: false as const, message: 'Promo kod etibarlı deyil' };
  if (subtotal < (p.minSubtotal ?? 0)) return { valid: false as const, message: `Minimum sifariş ${formatAzn(p.minSubtotal)}` };
  const discount = Math.min(subtotal, p.percentOff ? Math.round((subtotal * p.percentOff) / 100) : p.amountOff ?? 0);
  return { valid: true as const, code: snap.id, discount };
}

export const validatePromo = onCall({ region: REGION }, async (req) => {
  await requireUser(req, 'BUYER');
  const { code, subtotal } = parse(z.object({ code: z.string().min(1), subtotal: z.number().int().nonnegative() }), req.data);
  return checkPromo(code, subtotal);
});

/** Delivery fee + time for a store and address (shown on the cart/checkout screen). */
export const quote = onCall(opts, async (req) => {
  await requireUser(req, 'BUYER');
  const { storeId, lat, lng } = parse(z.object({ storeId: z.string(), lat: z.number(), lng: z.number() }), req.data);
  const store = (await db.doc(`stores/${storeId}`).get()).data() as StoreDoc | undefined;
  if (!store) throw notFound('Məkan tapılmadı');
  const km = distanceKm(store, { lat, lng });
  return { deliveryFee: deliveryFee(store.deliveryFee, km), distanceKm: Math.round(km * 10) / 10, delivers: km <= store.deliveryRadiusKm };
});

/* ------------------------------------------------------------------ */
/* Place order (server validates prices so clients can't change them)  */
/* ------------------------------------------------------------------ */

export const placeOrder = onCall(opts, async (req) => {
  const buyer = await requireUser(req, 'BUYER');
  const body = parse(
    z.object({
      storeId: z.string(),
      items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1).max(50), note: z.string().max(200).optional() })).min(1).max(50),
      address: z.object({ street: z.string().min(3), details: z.string().max(200).optional(), lat: z.number(), lng: z.number() }),
      note: z.string().max(500).optional(),
      promoCode: z.string().optional(),
    }),
    req.data,
  );

  const storeSnap = await db.doc(`stores/${body.storeId}`).get();
  const store = storeSnap.data() as StoreDoc | undefined;
  if (!store || !store.isActive) throw notFound('Məkan tapılmadı');
  if (!isOpenNow(store)) throw bad('Məkan hazırda bağlıdır');
  const km = distanceKm(store, body.address);
  if (km > store.deliveryRadiusKm) throw bad('Bu ünvana çatdırılma yoxdur');

  const productSnaps = await db.getAll(...body.items.map((i) => db.doc(`stores/${body.storeId}/products/${i.productId}`)));
  const items = body.items.map((i, idx) => {
    const p = productSnaps[idx].data() as ProductDoc | undefined;
    if (!p) throw bad('Məhsul tapılmadı');
    if (!p.isAvailable) throw bad(`"${p.name}" hazırda mövcud deyil`);
    return { productId: i.productId, name: p.name, price: p.price, quantity: i.quantity, note: i.note ?? null };
  });
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  if (subtotal < store.minOrder) throw bad(`Minimum sifariş məbləği ${formatAzn(store.minOrder)}`);

  let discount = 0;
  let promoCode: string | null = null;
  if (body.promoCode) {
    const promo = await checkPromo(body.promoCode, subtotal);
    if (!promo.valid) throw bad(promo.message);
    discount = promo.discount;
    promoCode = promo.code;
  }

  const fee = deliveryFee(store.deliveryFee, km);
  const r = await route(store, body.address);
  const orderRef = db.collection('orders').doc();

  const order: OrderDoc = {
    code: 0,
    status: 'PLACED',
    buyerId: buyer.id,
    buyer: { name: buyer.name, phone: buyer.phone },
    storeId: storeSnap.id,
    sellerId: store.ownerId,
    store: { name: store.name, address: store.address, lat: store.lat, lng: store.lng, phone: store.phone, logoUrl: store.logoUrl },
    courierId: null,
    courier: null,
    courierLocation: null,
    items,
    subtotal,
    deliveryFee: fee,
    discount,
    total: subtotal + fee - discount,
    courierEarning: Math.max(cfg.minCourierEarning, fee),
    promoCode,
    paymentMethod: 'CASH',
    address: { street: body.address.street, details: body.address.details ?? null, lat: body.address.lat, lng: body.address.lng },
    note: body.note ?? null,
    distanceKm: Math.round(km * 10) / 10,
    travelMinutes: r.minutes,
    route: r.polyline,
    prepMinutes: null,
    estimatedDeliveryAt: null,
    arrivingNotified: false,
    placedAt: Timestamp.now(),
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
  const eta = computeEta(order, store.avgPrepMinutes);
  order.estimatedDeliveryAt = eta ? Timestamp.fromDate(eta) : null;

  await db.runTransaction(async (tx) => {
    const counterRef = db.doc('counters/orders');
    const counter = await tx.get(counterRef);
    const code = (counter.get('next') as number | undefined) ?? 1001;
    tx.set(counterRef, { next: code + 1 }, { merge: true });
    tx.set(orderRef, { ...order, code });
    order.code = code;
  });

  const count = items.reduce((n, i) => n + i.quantity, 0);
  await notify(store.ownerId, `Yeni sifariş #${order.code}`, `${count} məhsul · ${formatAzn(order.total)}`, orderRef.id);
  return { id: orderRef.id, code: order.code };
});

/* ------------------------------------------------------------------ */
/* Status changes by seller / courier / buyer / admin                   */
/* ------------------------------------------------------------------ */

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('accept'), orderId: z.string(), prepMinutes: z.number().int().min(1).max(180) }),
  z.object({ action: z.literal('reject'), orderId: z.string(), reason: z.string().trim().min(2).max(300) }),
  z.object({ action: z.literal('ready'), orderId: z.string() }),
  z.object({ action: z.literal('claim'), orderId: z.string() }),
  z.object({ action: z.literal('pickedUp'), orderId: z.string() }),
  z.object({ action: z.literal('delivered'), orderId: z.string() }),
  z.object({ action: z.literal('cancel'), orderId: z.string(), reason: z.string().max(300).optional() }),
]);

const etaText = (d: Date | null) => (d ? ` Təxmini çatdırılma: ${formatTime(d)}.` : '');

export const orderAction = onCall(opts, async (req) => {
  const user = await requireUser(req);
  const a = parse(actionSchema, req.data);
  const ref = db.doc(`orders/${a.orderId}`);
  const now = Timestamp.now();

  // Everything that must be atomic happens in the transaction; notifications after.
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const o = snap.data() as OrderDoc | undefined;
    if (!o) throw notFound('Sifariş tapılmadı');
    const store = (await tx.get(db.doc(`stores/${o.storeId}`))).data() as StoreDoc | undefined;
    const avgPrep = store?.avgPrepMinutes ?? 15;
    let patch: Partial<OrderDoc> = {};

    const isSeller = user.role === 'SELLER' && o.sellerId === user.id;
    const isCourier = user.role === 'COURIER' && o.courierId === user.id;

    switch (a.action) {
      case 'accept':
        if (!isSeller) throw denied();
        if (o.status !== 'PLACED') throw bad('Sifariş artıq emal olunub');
        patch = { status: 'PREPARING', acceptedAt: now, prepMinutes: a.prepMinutes };
        break;
      case 'reject':
        if (!isSeller) throw denied();
        if (o.status !== 'PLACED') throw bad('Sifariş artıq emal olunub');
        patch = { status: 'REJECTED', cancelledAt: now, cancelReason: a.reason };
        break;
      case 'ready':
        if (!isSeller) throw denied();
        if (o.status !== 'PREPARING') throw bad('Sifariş hazırlanma mərhələsində deyil');
        patch = { status: 'READY', readyAt: now };
        break;
      case 'claim': {
        if (user.role !== 'COURIER' || user.status !== 'ACTIVE') throw denied('Hesabınız təsdiqlənməyib');
        if (o.courierId) throw bad('Bu sifarişi artıq başqa kuryer götürüb');
        if (o.status !== 'PREPARING' && o.status !== 'READY') throw bad('Sifariş mövcud deyil');
        const busy = await tx.get(db.collection('orders').where('courierId', '==', user.id).where('status', 'in', ['PREPARING', 'READY', 'PICKED_UP']).limit(1));
        if (!busy.empty) throw bad('Əvvəlcə aktiv çatdırılmanı tamamlayın');
        const c = (await tx.get(db.doc(`couriers/${user.id}`))).data() as CourierDoc | undefined;
        patch = {
          courierId: user.id,
          courier: { name: user.name, phone: user.phone, vehicle: c?.vehicle ?? 'SCOOTER' },
          assignedAt: now,
          courierLocation: c?.lat != null && c?.lng != null ? { lat: c.lat, lng: c.lng, heading: c.heading ?? null, at: now } : null,
        };
        break;
      }
      case 'pickedUp':
        if (!isCourier) throw denied();
        if (o.status !== 'READY' && o.status !== 'PREPARING') throw bad('Sifarişi götürmək mümkün deyil');
        patch = { status: 'PICKED_UP', pickedUpAt: now, readyAt: o.readyAt ?? now };
        break;
      case 'delivered':
        if (!isCourier) throw denied();
        if (o.status !== 'PICKED_UP') throw bad('Sifariş hələ götürülməyib');
        patch = { status: 'DELIVERED', deliveredAt: now, estimatedDeliveryAt: now };
        break;
      case 'cancel': {
        const isBuyer = user.role === 'BUYER' && o.buyerId === user.id;
        if (!isBuyer && user.role !== 'ADMIN') throw denied();
        if (isBuyer && o.status !== 'PLACED') throw bad('Sifariş qəbul edildikdən sonra ləğv etmək olmur');
        if (!['PLACED', 'PREPARING', 'READY', 'PICKED_UP'].includes(o.status)) throw bad('Sifariş aktiv deyil');
        patch = { status: 'CANCELLED', cancelledAt: now, cancelReason: a.reason || (isBuyer ? 'Müştəri tərəfindən ləğv edildi' : 'Admin tərəfindən ləğv edildi') };
        break;
      }
    }

    const next = { ...o, ...patch } as OrderDoc;
    if (a.action !== 'delivered') {
      const eta = computeEta(next, avgPrep);
      patch.estimatedDeliveryAt = eta ? Timestamp.fromDate(eta) : null;
      next.estimatedDeliveryAt = patch.estimatedDeliveryAt;
    }
    tx.update(ref, patch);
    return next;
  });

  const o = result;
  const eta = o.estimatedDeliveryAt?.toDate() ?? null;
  switch (a.action) {
    case 'accept':
      await notify(o.buyerId, 'Sifarişiniz qəbul edildi', `${o.store.name} sifarişinizi hazırlayır.${etaText(eta)}`, a.orderId);
      await notifyNearbyCouriers(a.orderId, o);
      break;
    case 'reject':
      await notify(o.buyerId, 'Sifariş rədd edildi', `${o.store.name}: ${o.cancelReason}`, a.orderId);
      break;
    case 'ready':
      if (o.courierId) await notify(o.courierId, `Sifariş #${o.code} hazırdır`, `${o.store.name} — götürə bilərsiniz`, a.orderId);
      break;
    case 'claim':
      await notify(o.buyerId, 'Kuryer təyin edildi', `${o.courier?.name} sifarişinizi çatdıracaq.${etaText(eta)}`, a.orderId);
      break;
    case 'pickedUp': {
      const mins = eta ? Math.max(1, Math.round((eta.getTime() - Date.now()) / 60_000)) : null;
      await notify(o.buyerId, 'Kuryer yoldadır', `Sifarişiniz yoldadır${mins ? `, təxminən ${mins} dəq` : ''}.`, a.orderId);
      break;
    }
    case 'delivered':
      await notify(o.buyerId, 'Sifariş çatdırıldı', 'Nuş olsun! Sifarişi qiymətləndirməyi unutmayın.', a.orderId);
      await notify(o.sellerId, `Sifariş #${o.code} çatdırıldı`, formatAzn(o.total), a.orderId);
      break;
    case 'cancel':
      await notify(o.sellerId, `Sifariş #${o.code} ləğv edildi`, o.cancelReason ?? '', a.orderId);
      if (o.courierId) await notify(o.courierId, `Sifariş #${o.code} ləğv edildi`, o.cancelReason ?? '', a.orderId);
      if (user.role === 'ADMIN') await notify(o.buyerId, 'Sifariş ləğv edildi', o.cancelReason ?? '', a.orderId);
      break;
  }
  return { ok: true };
});

/** Pings the nearest online couriers that a new order is waiting (couriers see it in their list). */
async function notifyNearbyCouriers(orderId: string, o: OrderDoc) {
  const staleBefore = Timestamp.fromMillis(Date.now() - cfg.courierStaleMin * 60_000);
  const online = await db.collection('couriers').where('isOnline', '==', true).where('lastSeenAt', '>', staleBefore).get();
  const nearest = online.docs
    .map((d) => ({ id: d.id, ...(d.data() as CourierDoc) }))
    .filter((c) => c.lat != null && c.lng != null)
    .map((c) => ({ ...c, km: distanceKm({ lat: c.lat!, lng: c.lng! }, o.store) }))
    .filter((c) => c.km <= cfg.courierSearchRadiusKm)
    .sort((a, b) => a.km - b.km)
    .slice(0, cfg.notifyCouriersCount);
  await Promise.all(
    nearest.map((c) =>
      notify(c.id, 'Yeni çatdırılma', `${o.store.name} (${c.km.toFixed(1)} km) → ${o.distanceKm} km · ${formatAzn(o.courierEarning)}`, orderId),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Rating                                                               */
/* ------------------------------------------------------------------ */

export const rateOrder = onCall({ region: REGION }, async (req) => {
  const user = await requireUser(req, 'BUYER');
  const body = parse(
    z.object({
      orderId: z.string(),
      storeRating: z.number().int().min(1).max(5),
      courierRating: z.number().int().min(1).max(5).optional(),
      comment: z.string().max(1000).optional(),
    }),
    req.data,
  );
  await db.runTransaction(async (tx) => {
    const ref = db.doc(`orders/${body.orderId}`);
    const o = (await tx.get(ref)).data() as OrderDoc | undefined;
    if (!o || o.buyerId !== user.id) throw notFound();
    if (o.status !== 'DELIVERED') throw bad('Yalnız çatdırılmış sifarişi qiymətləndirmək olar');
    if (o.storeRating) throw bad('Artıq qiymətləndirmisiniz');
    const storeRef = db.doc(`stores/${o.storeId}`);
    const s = (await tx.get(storeRef)).data() as StoreDoc;
    const count = (s.ratingCount ?? 0) + 1;
    // Ratings are 1–5 stars; stores show them on a 10-point scale like the seed data.
    const rating = Math.round((((s.rating ?? 0) * (s.ratingCount ?? 0) + body.storeRating * 2) / count) * 10) / 10;
    tx.update(ref, { storeRating: body.storeRating, courierRating: body.courierRating ?? null, reviewComment: body.comment ?? null });
    tx.update(storeRef, { rating, ratingCount: count });
  });
  return { ok: true };
});

