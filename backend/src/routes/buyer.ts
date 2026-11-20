import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { deliveryFee, distanceKm } from '../lib/geo';
import { isOpenNow } from '../lib/time';
import { parse } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import { afterPlaced, cancelOrder } from '../services/lifecycle';
import { canViewOrder, loadOrder, orderInclude } from '../services/orders';
import { checkPromo, storeCard } from './public';

export const buyerRouter = Router();

/* ---------- Addresses ---------- */

const addressSchema = z.object({
  label: z.string().trim().min(1).default('Ev'),
  street: z.string().trim().min(3),
  details: z.string().trim().optional(),
  lat: z.number(),
  lng: z.number(),
});

buyerRouter.get('/addresses', requireAuth('BUYER'), async (req, res) => {
  res.json(await prisma.address.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' } }));
});

buyerRouter.post('/addresses', requireAuth('BUYER'), async (req, res) => {
  const body = parse(addressSchema, req.body);
  res.json(await prisma.address.create({ data: { ...body, userId: req.user!.id } }));
});

buyerRouter.delete('/addresses/:id', requireAuth('BUYER'), async (req, res) => {
  await prisma.address.deleteMany({ where: { id: String(req.params.id), userId: req.user!.id } });
  res.json({ ok: true });
});

/* ---------- Favorites ---------- */

buyerRouter.get('/favorites', requireAuth('BUYER'), async (req, res) => {
  const lat = Number(req.query.lat) || 40.4093;
  const lng = Number(req.query.lng) || 49.8671;
  const favs = await prisma.favorite.findMany({ where: { userId: req.user!.id }, include: { store: true } });
  res.json(favs.filter((f) => f.store.isActive).map((f) => storeCard(f.store, lat, lng)));
});

buyerRouter.post('/favorites/:storeId', requireAuth('BUYER'), async (req, res) => {
  const key = { userId: req.user!.id, storeId: String(req.params.storeId) };
  const existing = await prisma.favorite.findUnique({ where: { userId_storeId: key } });
  if (existing) await prisma.favorite.delete({ where: { userId_storeId: key } });
  else await prisma.favorite.create({ data: key });
  res.json({ favorite: !existing });
});

buyerRouter.get('/favorites/ids', requireAuth('BUYER'), async (req, res) => {
  const favs = await prisma.favorite.findMany({ where: { userId: req.user!.id }, select: { storeId: true } });
  res.json(favs.map((f) => f.storeId));
});

/* ---------- Orders ---------- */

const orderSchema = z.object({
  storeId: z.string(),
  items: z
    .array(z.object({ productId: z.string(), quantity: z.number().int().min(1).max(50), note: z.string().max(200).optional() }))
    .min(1),
  address: z.object({ street: z.string().min(3), details: z.string().optional(), lat: z.number(), lng: z.number() }),
  note: z.string().max(500).optional(),
  promoCode: z.string().optional(),
});

buyerRouter.post('/orders', requireAuth('BUYER'), async (req, res) => {
  const body = parse(orderSchema, req.body);
  const store = await prisma.store.findUnique({ where: { id: body.storeId } });
  if (!store || !store.isActive) throw notFound('Məkan tapılmadı');
  if (!isOpenNow(store)) throw badRequest('Məkan hazırda bağlıdır');

  const km = distanceKm(store.lat, store.lng, body.address.lat, body.address.lng);
  if (km > store.deliveryRadiusKm) throw badRequest('Bu ünvana çatdırılma yoxdur');

  const products = await prisma.product.findMany({
    where: { id: { in: body.items.map((i) => i.productId) }, storeId: store.id },
  });
  const items = body.items.map((i) => {
    const p = products.find((x) => x.id === i.productId);
    if (!p) throw badRequest('Məhsul tapılmadı');
    if (!p.isAvailable) throw badRequest(`"${p.name}" hazırda mövcud deyil`);
    return { productId: p.id, name: p.name, price: p.price, quantity: i.quantity, note: i.note };
  });

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  if (subtotal < store.minOrder) throw badRequest(`Minimum sifariş məbləği ${(store.minOrder / 100).toFixed(2)} ₼`);

  let discount = 0;
  let promoCode: string | undefined;
  if (body.promoCode) {
    const promo = await checkPromo(body.promoCode, subtotal);
    if (!promo.valid) throw badRequest(promo.message);
    discount = promo.discount;
    promoCode = promo.code;
  }

  const fee = deliveryFee(store.deliveryFee, km);
  const order = await prisma.order.create({
    data: {
      buyerId: req.user!.id,
      storeId: store.id,
      items: { create: items },
      subtotal,
      deliveryFee: fee,
      discount,
      total: subtotal + fee - discount,
      courierEarning: Math.max(150, fee),
      promoCode,
      addressText: body.address.street,
      addressDetails: body.address.details,
      lat: body.address.lat,
      lng: body.address.lng,
      note: body.note,
      distanceKm: Math.round(km * 10) / 10,
    },
  });
  res.json(await afterPlaced(order.id));
});

buyerRouter.get('/orders/mine', requireAuth('BUYER'), async (req, res) => {
  res.json(
    await prisma.order.findMany({ where: { buyerId: req.user!.id }, include: orderInclude, orderBy: { placedAt: 'desc' }, take: 50 }),
  );
});

// Shared by all roles: order details for tracking
buyerRouter.get('/orders/:id', requireAuth(), async (req, res) => {
  const order = await loadOrder(String(req.params.id));
  if (!order) throw notFound('Sifariş tapılmadı');
  if (!canViewOrder(req.user!, order)) throw forbidden();
  res.json(order);
});

buyerRouter.post('/orders/:id/cancel', requireAuth('BUYER', 'ADMIN'), async (req, res) => {
  const order = await loadOrder(String(req.params.id));
  if (!order) throw notFound();
  if (req.user!.role === 'BUYER' && order.buyerId !== req.user!.id) throw forbidden();
  const reason = typeof req.body?.reason === 'string' && req.body.reason ? req.body.reason : 'Müştəri tərəfindən ləğv edildi';
  res.json(await cancelOrder(order.id, req.user!.role === 'ADMIN' ? 'ADMIN' : 'BUYER', reason));
});

buyerRouter.post('/orders/:id/rate', requireAuth('BUYER'), async (req, res) => {
  const body = parse(
    z.object({
      storeRating: z.number().int().min(1).max(5),
      courierRating: z.number().int().min(1).max(5).optional(),
      comment: z.string().max(1000).optional(),
    }),
    req.body,
  );
  const order = await prisma.order.findUnique({ where: { id: String(req.params.id) } });
  if (!order || order.buyerId !== req.user!.id) throw notFound();
  if (order.status !== 'DELIVERED') throw badRequest('Yalnız çatdırılmış sifarişi qiymətləndirmək olar');
  if (order.storeRating) throw badRequest('Artıq qiymətləndirmisiniz');

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: { storeRating: body.storeRating, courierRating: body.courierRating, reviewComment: body.comment },
    });
    const store = await tx.store.findUniqueOrThrow({ where: { id: order.storeId } });
    const count = store.ratingCount + 1;
    await tx.store.update({
      where: { id: store.id },
      data: { ratingCount: count, rating: Math.round(((store.rating * store.ratingCount + body.storeRating) / count) * 10) / 10 },
    });
  });
  res.json({ ok: true });
});
