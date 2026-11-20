import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { config } from '../lib/config';
import { prisma } from '../lib/db';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { distanceKm, travelMinutes } from '../lib/geo';
import { formatAzn, formatTime } from '../lib/money';
import { computeEta } from './eta';
import { notify } from './notify';
import { ACTIVE_STATUSES, loadOrder, orderInclude, type FullOrder } from './orders';
import { broadcastOrder, emitToUser, getIo, rooms } from './realtime';

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

async function storePrep(storeId: string) {
  const s = await prisma.store.findUnique({ where: { id: storeId }, select: { avgPrepMinutes: true } });
  return s?.avgPrepMinutes ?? 15;
}

/** Apply a change, recompute the ETA and broadcast to everyone involved. */
async function update(orderId: string, data: Prisma.OrderUpdateInput): Promise<FullOrder> {
  let order = await prisma.order.update({ where: { id: orderId }, data, include: orderInclude });
  const eta = computeEta(order, await storePrep(order.storeId));
  if (eta && eta.getTime() !== order.estimatedDeliveryAt?.getTime()) {
    order = await prisma.order.update({ where: { id: orderId }, data: { estimatedDeliveryAt: eta }, include: orderInclude });
  }
  broadcastOrder(order);
  return order;
}

async function mustLoad(orderId: string) {
  const order = await loadOrder(orderId);
  if (!order) throw notFound('Sifariş tapılmadı');
  return order;
}

const etaText = (o: FullOrder) => (o.estimatedDeliveryAt ? ` Təxmini çatdırılma: ${formatTime(o.estimatedDeliveryAt)}.` : '');

/* ------------------------------------------------------------------ */
/* Placing                                                              */
/* ------------------------------------------------------------------ */

export async function afterPlaced(orderId: string) {
  const order = await update(orderId, {});
  const count = order.items.reduce((n, i) => n + i.quantity, 0);
  await notify(order.store.ownerId, `Yeni sifariş #${order.code}`, `${count} məhsul · ${formatAzn(order.total)}`, order.id);
  return order;
}

/* ------------------------------------------------------------------ */
/* Seller actions                                                       */
/* ------------------------------------------------------------------ */

export async function sellerAccept(sellerId: string, orderId: string, prepMinutes: number) {
  const o = await mustLoad(orderId);
  if (o.store.ownerId !== sellerId) throw forbidden();
  if (o.status !== 'PLACED') throw badRequest('Sifariş artıq emal olunub');
  const order = await update(orderId, { status: 'PREPARING', acceptedAt: new Date(), prepMinutes });
  await notify(order.buyerId, 'Sifarişiniz qəbul edildi', `${order.store.name} sifarişinizi hazırlayır.${etaText(order)}`, order.id);
  void dispatchOrder(order.id);
  return order;
}

export async function sellerReject(sellerId: string, orderId: string, reason: string) {
  const o = await mustLoad(orderId);
  if (o.store.ownerId !== sellerId) throw forbidden();
  if (o.status !== 'PLACED') throw badRequest('Sifariş artıq emal olunub');
  const order = await update(orderId, { status: 'REJECTED', cancelledAt: new Date(), cancelReason: reason, offeredCourierId: null });
  await notify(order.buyerId, 'Sifariş rədd edildi', `${order.store.name}: ${reason}`, order.id);
  return order;
}

export async function sellerReady(sellerId: string, orderId: string) {
  const o = await mustLoad(orderId);
  if (o.store.ownerId !== sellerId) throw forbidden();
  if (o.status !== 'PREPARING') throw badRequest('Sifariş hazırlanma mərhələsində deyil');
  const order = await update(orderId, { status: 'READY', readyAt: new Date() });
  if (order.courierId) {
    await notify(order.courierId, `Sifariş #${order.code} hazırdır`, `${order.store.name} — götürə bilərsiniz`, order.id);
  } else {
    void dispatchOrder(order.id);
  }
  return order;
}

/* ------------------------------------------------------------------ */
/* Buyer / admin cancel                                                 */
/* ------------------------------------------------------------------ */

export async function cancelOrder(orderId: string, by: 'BUYER' | 'ADMIN', reason: string) {
  const o = await mustLoad(orderId);
  if (by === 'BUYER' && o.status !== 'PLACED') throw badRequest('Sifariş qəbul edildikdən sonra ləğv etmək olmur');
  if (!(ACTIVE_STATUSES as readonly string[]).includes(o.status)) throw badRequest('Sifariş aktiv deyil');
  const order = await update(orderId, { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason, offeredCourierId: null });
  await notify(order.store.ownerId, `Sifariş #${order.code} ləğv edildi`, reason, order.id);
  if (order.courierId) await notify(order.courierId, `Sifariş #${order.code} ləğv edildi`, reason, order.id);
  if (by === 'ADMIN') await notify(order.buyerId, 'Sifariş ləğv edildi', reason, order.id);
  return order;
}

/* ------------------------------------------------------------------ */
/* Courier dispatch                                                     */
/* ------------------------------------------------------------------ */

async function busyCourierIds(): Promise<Set<string>> {
  const now = new Date();
  const [active, offered] = await Promise.all([
    prisma.order.findMany({
      where: { courierId: { not: null }, status: { in: ['PREPARING', 'READY', 'PICKED_UP'] } },
      select: { courierId: true },
    }),
    prisma.order.findMany({
      where: { offeredCourierId: { not: null }, offerExpiresAt: { gt: now } },
      select: { offeredCourierId: true },
    }),
  ]);
  return new Set([...active.map((a) => a.courierId!), ...offered.map((o) => o.offeredCourierId!)]);
}

/** Offer the order to the nearest free online courier. Called on accept, on timeouts and by the sweeper. */
export async function dispatchOrder(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { store: true } });
  if (!order || order.courierId || !['PREPARING', 'READY'].includes(order.status)) return;

  const now = new Date();
  const declined = [...order.declinedCourierIds];
  if (order.offeredCourierId) {
    if (order.offerExpiresAt && order.offerExpiresAt > now) return; // offer still pending
    declined.push(order.offeredCourierId); // timed out = declined
    emitToUser(order.offeredCourierId, 'courier:offer_expired', { orderId });
  }

  const busy = await busyCourierIds();
  const candidates = await prisma.courierProfile.findMany({
    where: {
      isOnline: true,
      lat: { not: null },
      lng: { not: null },
      lastSeenAt: { gt: new Date(now.getTime() - config.courierOnlineStaleMin * 60_000) },
      user: { status: 'ACTIVE' },
    },
  });
  const free = candidates
    .filter((c) => !busy.has(c.userId) && !declined.includes(c.userId))
    .map((c) => ({ ...c, km: distanceKm(c.lat!, c.lng!, order.store.lat, order.store.lng) }))
    .filter((c) => c.km <= 15)
    .sort((a, b) => a.km - b.km);

  const next = free[0];
  if (!next) {
    // Nobody available. If everyone declined, start over on the next sweep.
    const everyoneDeclined = candidates.length > 0 && candidates.every((c) => declined.includes(c.userId) || busy.has(c.userId));
    await prisma.order.update({
      where: { id: orderId },
      data: { offeredCourierId: null, offerExpiresAt: null, declinedCourierIds: everyoneDeclined ? [] : declined },
    });
    return;
  }

  await prisma.order.update({
    where: { id: orderId },
    data: {
      offeredCourierId: next.userId,
      offerExpiresAt: new Date(now.getTime() + config.offerTimeoutSec * 1000),
      declinedCourierIds: declined,
    },
  });
  const full = await loadOrder(orderId);
  emitToUser(next.userId, 'courier:offer', { order: full, expiresInSec: config.offerTimeoutSec, distanceToStoreKm: next.km });
  await notify(
    next.userId,
    'Yeni çatdırılma təklifi',
    `${order.store.name} → ${order.distanceKm.toFixed(1)} km · ${formatAzn(order.courierEarning)}`,
    orderId,
  );
}

export async function courierAcceptOffer(courierId: string, orderId: string) {
  const now = new Date();
  const res = await prisma.order.updateMany({
    where: { id: orderId, offeredCourierId: courierId, offerExpiresAt: { gt: now }, courierId: null },
    data: { courierId, assignedAt: now, offeredCourierId: null, offerExpiresAt: null },
  });
  if (res.count === 0) throw badRequest('Təklifin vaxtı bitib');
  const order = await update(orderId, {});
  await notify(order.buyerId, 'Kuryer təyin edildi', `${order.courier?.name} sifarişinizi çatdıracaq.${etaText(order)}`, order.id);
  return order;
}

export async function courierDeclineOffer(courierId: string, orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.offeredCourierId !== courierId) return;
  await prisma.order.update({
    where: { id: orderId },
    data: { offeredCourierId: null, offerExpiresAt: null, declinedCourierIds: { push: courierId } },
  });
  void dispatchOrder(orderId);
}

export async function courierPickedUp(courierId: string, orderId: string) {
  const o = await mustLoad(orderId);
  if (o.courierId !== courierId) throw forbidden();
  if (o.status !== 'READY' && o.status !== 'PREPARING') throw badRequest('Sifarişi götürmək mümkün deyil');
  const order = await update(orderId, { status: 'PICKED_UP', pickedUpAt: new Date(), readyAt: o.readyAt ?? new Date() });
  const mins = order.estimatedDeliveryAt ? Math.max(1, Math.round((order.estimatedDeliveryAt.getTime() - Date.now()) / 60_000)) : null;
  await notify(order.buyerId, 'Kuryer yoldadır', `Sifarişiniz yoldadır${mins ? `, təxminən ${mins} dəq` : ''}.`, order.id);
  return order;
}

export async function courierDelivered(courierId: string, orderId: string) {
  const o = await mustLoad(orderId);
  if (o.courierId !== courierId) throw forbidden();
  if (o.status !== 'PICKED_UP') throw badRequest('Sifariş hələ götürülməyib');
  const order = await update(orderId, { status: 'DELIVERED', deliveredAt: new Date(), estimatedDeliveryAt: new Date() });
  await notify(order.buyerId, 'Sifariş çatdırıldı', 'Nuş olsun! Sifarişi qiymətləndirməyi unutmayın.', order.id);
  await notify(order.store.ownerId, `Sifariş #${order.code} çatdırıldı`, formatAzn(order.total), order.id);
  return order;
}

/* ------------------------------------------------------------------ */
/* Courier GPS                                                          */
/* ------------------------------------------------------------------ */

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  heading: z.number().nullable().optional(),
});

const lastEtaWrite = new Map<string, number>();

export async function updateCourierLocation(courierId: string, raw: unknown) {
  const loc = locationSchema.safeParse(raw);
  if (!loc.success) return;
  const { lat, lng, heading } = loc.data;
  await prisma.courierProfile.update({
    where: { userId: courierId },
    data: { lat, lng, heading: heading ?? null, lastSeenAt: new Date() },
  });

  const active = await prisma.order.findMany({
    where: { courierId, status: { in: ['PREPARING', 'READY', 'PICKED_UP'] } },
    include: orderInclude,
  });
  for (const order of active) {
    const eta = computeEta(order, 15);
    getIo().to([rooms.order(order.id), rooms.user(order.buyerId), rooms.admins]).emit('courier:location', {
      orderId: order.id,
      lat,
      lng,
      heading: heading ?? null,
      estimatedDeliveryAt: eta,
    });

    // Persist the ETA at most every 30 s per order
    const last = lastEtaWrite.get(order.id) ?? 0;
    if (eta && Date.now() - last > 30_000) {
      lastEtaWrite.set(order.id, Date.now());
      await prisma.order.update({ where: { id: order.id }, data: { estimatedDeliveryAt: eta } });
    }

    if (order.status === 'PICKED_UP' && !order.arrivingNotified) {
      const km = distanceKm(lat, lng, order.lat, order.lng);
      if (km <= config.arrivingDistanceKm) {
        await prisma.order.update({ where: { id: order.id }, data: { arrivingNotified: true } });
        await notify(order.buyerId, 'Kuryer yaxınlaşır', `Kuryer təxminən ${Math.max(1, travelMinutes(km))} dəqiqəyə çatacaq.`, order.id);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Background sweeper: retries dispatch for orders without a courier.    */
/* ------------------------------------------------------------------ */

export function startDispatchSweeper() {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const waiting = await prisma.order.findMany({
        where: { courierId: null, status: { in: ['PREPARING', 'READY'] } },
        select: { id: true },
      });
      for (const w of waiting) await dispatchOrder(w.id);
    } catch (e) {
      console.error('dispatch sweep failed', e);
    } finally {
      running = false;
    }
  }, 5_000);
}
