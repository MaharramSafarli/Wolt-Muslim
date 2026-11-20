import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { parse, phoneSchema } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import { cancelOrder } from '../services/lifecycle';
import { notify } from '../services/notify';
import { ACTIVE_STATUSES, orderInclude } from '../services/orders';
import { publicUser } from './auth';

export const adminRouter = Router();
adminRouter.use(requireAuth('ADMIN'));

adminRouter.get('/stats', async (_req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [today, active, newApps, pendingCouriers, onlineCouriers, stores, buyers] = await Promise.all([
    prisma.order.aggregate({ where: { status: 'DELIVERED', deliveredAt: { gte: startOfDay } }, _sum: { total: true }, _count: true }),
    prisma.order.count({ where: { status: { in: [...ACTIVE_STATUSES] } } }),
    prisma.sellerApplication.count({ where: { status: 'NEW' } }),
    prisma.user.count({ where: { role: 'COURIER', status: 'PENDING' } }),
    prisma.courierProfile.count({ where: { isOnline: true, lastSeenAt: { gt: new Date(Date.now() - 5 * 60_000) } } }),
    prisma.store.count({ where: { isActive: true } }),
    prisma.user.count({ where: { role: 'BUYER' } }),
  ]);
  res.json({
    todayRevenue: today._sum.total ?? 0,
    todayOrders: today._count,
    activeOrders: active,
    newApplications: newApps,
    pendingCouriers,
    onlineCouriers,
    stores,
    buyers,
  });
});

/* ---------- Partner applications ---------- */

adminRouter.get('/applications', async (req, res) => {
  const status = typeof req.query.status === 'string' ? (req.query.status as 'NEW') : undefined;
  res.json(await prisma.sellerApplication.findMany({ where: status ? { status } : {}, orderBy: { createdAt: 'desc' } }));
});

adminRouter.patch('/applications/:id', async (req, res) => {
  const body = parse(
    z.object({ status: z.enum(['NEW', 'CONTACTED', 'REJECTED']).optional(), adminNote: z.string().max(2000).optional() }),
    req.body,
  );
  res.json(await prisma.sellerApplication.update({ where: { id: req.params.id }, data: body }));
});

const newSellerSchema = z.object({
  ownerName: z.string().trim().min(2),
  phone: phoneSchema,
  password: z.string().min(6).optional(),
  storeName: z.string().trim().min(2),
  type: z.enum(['RESTAURANT', 'STORE']).default('RESTAURANT'),
  tags: z.array(z.string()).default([]),
  address: z.string().trim().min(3),
  lat: z.number(),
  lng: z.number(),
  deliveryFee: z.number().int().min(0).default(199),
  minOrder: z.number().int().min(0).default(500),
});

/** Creates the seller account + store. Returns a temporary password to hand to the seller. */
async function createSeller(data: z.infer<typeof newSellerSchema>) {
  const password = data.password ?? crypto.randomBytes(4).toString('hex');
  let user = await prisma.user.findUnique({ where: { phone: data.phone } });
  if (user && user.role !== 'SELLER') throw badRequest('Bu nömrə başqa rolda istifadə olunur');
  if (!user) {
    user = await prisma.user.create({
      data: { name: data.ownerName, phone: data.phone, role: 'SELLER', passwordHash: await bcrypt.hash(password, 10) },
    });
  }
  const store = await prisma.store.create({
    data: {
      ownerId: user.id,
      name: data.storeName,
      type: data.type,
      tags: data.tags,
      address: data.address,
      lat: data.lat,
      lng: data.lng,
      phone: data.phone,
      deliveryFee: data.deliveryFee,
      minOrder: data.minOrder,
      isOpen: false, // seller opens it once the menu is ready
    },
  });
  return { user: { id: user.id, name: user.name, phone: user.phone }, store, tempPassword: data.password ? null : password };
}

adminRouter.post('/applications/:id/approve', async (req, res) => {
  const app = await prisma.sellerApplication.findUnique({ where: { id: req.params.id } });
  if (!app) throw notFound();
  const data = parse(newSellerSchema, req.body);
  const result = await createSeller(data);
  await prisma.sellerApplication.update({ where: { id: app.id }, data: { status: 'APPROVED', storeId: result.store.id } });
  res.json(result);
});

adminRouter.post('/sellers', async (req, res) => {
  res.json(await createSeller(parse(newSellerSchema, req.body)));
});

/* ---------- Stores ---------- */

adminRouter.get('/stores', async (_req, res) => {
  res.json(
    await prisma.store.findMany({
      include: { owner: { select: { id: true, name: true, phone: true } }, _count: { select: { orders: true, products: true } } },
      orderBy: { createdAt: 'desc' },
    }),
  );
});

adminRouter.patch('/stores/:id', async (req, res) => {
  const body = parse(z.object({ isActive: z.boolean().optional(), isOpen: z.boolean().optional() }), req.body);
  res.json(await prisma.store.update({ where: { id: req.params.id }, data: body }));
});

/* ---------- Users / couriers ---------- */

adminRouter.get('/users', async (req, res) => {
  const role = typeof req.query.role === 'string' ? (req.query.role as 'BUYER') : undefined;
  const status = typeof req.query.status === 'string' ? (req.query.status as 'ACTIVE') : undefined;
  res.json(
    await prisma.user.findMany({
      where: { ...(role ? { role } : {}), ...(status ? { status } : {}) },
      select: { ...publicUser, courier: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
  );
});

adminRouter.patch('/users/:id', async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['ACTIVE', 'PENDING', 'BLOCKED']) }), req.body);
  const before = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!before) throw notFound();
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { status }, select: publicUser });
  if (before.role === 'COURIER' && before.status === 'PENDING' && status === 'ACTIVE') {
    await notify(user.id, 'Hesabınız təsdiqləndi', 'İndi onlayn olub sifariş qəbul edə bilərsiniz.');
  }
  if (status === 'BLOCKED' && before.role === 'COURIER') {
    await prisma.courierProfile.update({ where: { userId: user.id }, data: { isOnline: false } });
  }
  res.json(user);
});

/* ---------- Orders ---------- */

adminRouter.get('/orders', async (req, res) => {
  const active = req.query.active === '1';
  res.json(
    await prisma.order.findMany({
      where: active ? { status: { in: [...ACTIVE_STATUSES] } } : {},
      include: orderInclude,
      orderBy: { placedAt: 'desc' },
      take: 200,
    }),
  );
});

adminRouter.post('/orders/:id/cancel', async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().min(2).default('Admin tərəfindən ləğv edildi') }), req.body ?? {});
  res.json(await cancelOrder(String(req.params.id), 'ADMIN', reason));
});

/* ---------- Promo codes ---------- */

adminRouter.get('/promos', async (_req, res) => {
  res.json(await prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } }));
});

adminRouter.post('/promos', async (req, res) => {
  const body = parse(
    z
      .object({
        code: z.string().trim().min(3).transform((s) => s.toUpperCase()),
        percentOff: z.number().int().min(1).max(100).optional(),
        amountOff: z.number().int().min(1).optional(),
        minSubtotal: z.number().int().min(0).default(0),
        expiresAt: z.string().datetime().optional(),
      })
      .refine((b) => b.percentOff || b.amountOff, 'Endirim faizi və ya məbləği lazımdır'),
    req.body,
  );
  res.json(await prisma.promoCode.create({ data: body }));
});

adminRouter.patch('/promos/:id', async (req, res) => {
  const { isActive } = parse(z.object({ isActive: z.boolean() }), req.body);
  res.json(await prisma.promoCode.update({ where: { id: req.params.id }, data: { isActive } }));
});
