import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { parse } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import { sellerAccept, sellerReady, sellerReject } from '../services/lifecycle';
import { ACTIVE_STATUSES, orderInclude } from '../services/orders';

export const sellerRouter = Router();
sellerRouter.use(requireAuth('SELLER'));

async function myStore(userId: string) {
  const store = await prisma.store.findFirst({ where: { ownerId: userId }, orderBy: { createdAt: 'asc' } });
  if (!store) throw notFound('Sizə bağlı məkan yoxdur. Admin ilə əlaqə saxlayın.');
  return store;
}

const hhmm = z.string().regex(/^\d{2}:\d{2}$/, 'Format: 09:00');

sellerRouter.get('/store', async (req, res) => {
  res.json(await myStore(req.user!.id));
});

sellerRouter.patch('/store', async (req, res) => {
  const store = await myStore(req.user!.id);
  const body = parse(
    z.object({
      name: z.string().trim().min(2).optional(),
      description: z.string().max(500).optional(),
      tags: z.array(z.string().trim().min(1)).max(8).optional(),
      logoUrl: z.string().url().nullable().optional(),
      coverUrl: z.string().url().nullable().optional(),
      phone: z.string().optional(),
      address: z.string().min(3).optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
      deliveryFee: z.number().int().min(0).optional(),
      minOrder: z.number().int().min(0).optional(),
      avgPrepMinutes: z.number().int().min(1).max(180).optional(),
      opensAt: hhmm.optional(),
      closesAt: hhmm.optional(),
      isOpen: z.boolean().optional(),
    }),
    req.body,
  );
  res.json(await prisma.store.update({ where: { id: store.id }, data: body }));
});

/* ---------- Orders ---------- */

sellerRouter.get('/orders', async (req, res) => {
  const store = await myStore(req.user!.id);
  const active = req.query.active === '1';
  res.json(
    await prisma.order.findMany({
      where: { storeId: store.id, ...(active ? { status: { in: [...ACTIVE_STATUSES] } } : {}) },
      include: orderInclude,
      orderBy: { placedAt: active ? 'asc' : 'desc' },
      take: active ? 200 : 100,
    }),
  );
});

sellerRouter.post('/orders/:id/accept', async (req, res) => {
  const { prepMinutes } = parse(z.object({ prepMinutes: z.number().int().min(1).max(180) }), req.body);
  res.json(await sellerAccept(req.user!.id, String(req.params.id), prepMinutes));
});

sellerRouter.post('/orders/:id/reject', async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(2) }), req.body);
  res.json(await sellerReject(req.user!.id, String(req.params.id), reason));
});

sellerRouter.post('/orders/:id/ready', async (req, res) => {
  res.json(await sellerReady(req.user!.id, String(req.params.id)));
});

/* ---------- Menu ---------- */

sellerRouter.get('/menu', async (req, res) => {
  const store = await myStore(req.user!.id);
  res.json(
    await prisma.menuCategory.findMany({
      where: { storeId: store.id },
      orderBy: { sort: 'asc' },
      include: { products: { orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }] } },
    }),
  );
});

sellerRouter.post('/categories', async (req, res) => {
  const store = await myStore(req.user!.id);
  const { name } = parse(z.object({ name: z.string().trim().min(1) }), req.body);
  const count = await prisma.menuCategory.count({ where: { storeId: store.id } });
  res.json(await prisma.menuCategory.create({ data: { storeId: store.id, name, sort: count } }));
});

sellerRouter.patch('/categories/:id', async (req, res) => {
  const store = await myStore(req.user!.id);
  const body = parse(z.object({ name: z.string().trim().min(1).optional(), sort: z.number().int().optional() }), req.body);
  const r = await prisma.menuCategory.updateMany({ where: { id: req.params.id, storeId: store.id }, data: body });
  if (!r.count) throw notFound();
  res.json({ ok: true });
});

sellerRouter.delete('/categories/:id', async (req, res) => {
  const store = await myStore(req.user!.id);
  await prisma.menuCategory.deleteMany({ where: { id: req.params.id, storeId: store.id } });
  res.json({ ok: true });
});

const productSchema = z.object({
  categoryId: z.string(),
  name: z.string().trim().min(1),
  description: z.string().max(500).default(''),
  price: z.number().int().min(1),
  imageUrl: z.string().url().nullable().optional(),
  isAvailable: z.boolean().default(true),
});

sellerRouter.post('/products', async (req, res) => {
  const store = await myStore(req.user!.id);
  const body = parse(productSchema, req.body);
  const cat = await prisma.menuCategory.findFirst({ where: { id: body.categoryId, storeId: store.id } });
  if (!cat) throw badRequest('Kateqoriya tapılmadı');
  res.json(await prisma.product.create({ data: { ...body, storeId: store.id } }));
});

sellerRouter.patch('/products/:id', async (req, res) => {
  const store = await myStore(req.user!.id);
  const body = parse(productSchema.partial(), req.body);
  if (body.categoryId) {
    const cat = await prisma.menuCategory.findFirst({ where: { id: body.categoryId, storeId: store.id } });
    if (!cat) throw badRequest('Kateqoriya tapılmadı');
  }
  const r = await prisma.product.updateMany({ where: { id: req.params.id, storeId: store.id }, data: body });
  if (!r.count) throw notFound();
  res.json(await prisma.product.findUnique({ where: { id: req.params.id } }));
});

sellerRouter.delete('/products/:id', async (req, res) => {
  const store = await myStore(req.user!.id);
  await prisma.product.deleteMany({ where: { id: req.params.id, storeId: store.id } });
  res.json({ ok: true });
});

/* ---------- Stats ---------- */

sellerRouter.get('/stats', async (req, res) => {
  const store = await myStore(req.user!.id);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const [today, week, active] = await Promise.all([
    prisma.order.aggregate({ where: { storeId: store.id, status: 'DELIVERED', deliveredAt: { gte: startOfDay } }, _sum: { subtotal: true }, _count: true }),
    prisma.order.aggregate({ where: { storeId: store.id, status: 'DELIVERED', deliveredAt: { gte: weekAgo } }, _sum: { subtotal: true }, _count: true }),
    prisma.order.count({ where: { storeId: store.id, status: { in: [...ACTIVE_STATUSES] } } }),
  ]);
  res.json({
    todayRevenue: today._sum.subtotal ?? 0,
    todayOrders: today._count,
    weekRevenue: week._sum.subtotal ?? 0,
    weekOrders: week._count,
    activeOrders: active,
    rating: store.rating,
    ratingCount: store.ratingCount,
  });
});
