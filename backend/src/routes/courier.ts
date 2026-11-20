import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { forbidden } from '../lib/errors';
import { parse } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import {
  courierAcceptOffer,
  courierDeclineOffer,
  courierDelivered,
  courierPickedUp,
  dispatchOrder,
  updateCourierLocation,
} from '../services/lifecycle';
import { orderInclude } from '../services/orders';

export const courierRouter = Router();
courierRouter.use(requireAuth('COURIER'));

// Pending couriers can read their profile but not work
async function mustBeApproved(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (u?.status !== 'ACTIVE') throw forbidden('Hesabınız hələ təsdiqlənməyib');
}

courierRouter.get('/profile', async (req, res) => {
  res.json(await prisma.courierProfile.findUnique({ where: { userId: req.user!.id } }));
});

courierRouter.post('/online', async (req, res) => {
  await mustBeApproved(req.user!.id);
  const { isOnline, lat, lng } = parse(
    z.object({ isOnline: z.boolean(), lat: z.number().optional(), lng: z.number().optional() }),
    req.body,
  );
  const profile = await prisma.courierProfile.update({
    where: { userId: req.user!.id },
    data: { isOnline, ...(lat != null && lng != null ? { lat, lng, lastSeenAt: new Date() } : {}) },
  });
  if (isOnline) {
    // Immediately try to give this courier waiting orders
    const waiting = await prisma.order.findMany({ where: { courierId: null, status: { in: ['PREPARING', 'READY'] } }, select: { id: true } });
    for (const w of waiting) void dispatchOrder(w.id);
  }
  res.json(profile);
});

courierRouter.post('/location', async (req, res) => {
  await updateCourierLocation(req.user!.id, req.body);
  res.json({ ok: true });
});

// Current offer + active deliveries (used when the app opens)
courierRouter.get('/current', async (req, res) => {
  const now = new Date();
  const [offer, active, profile] = await Promise.all([
    prisma.order.findFirst({ where: { offeredCourierId: req.user!.id, offerExpiresAt: { gt: now } }, include: orderInclude }),
    prisma.order.findMany({
      where: { courierId: req.user!.id, status: { in: ['PREPARING', 'READY', 'PICKED_UP'] } },
      include: orderInclude,
      orderBy: { assignedAt: 'asc' },
    }),
    prisma.courierProfile.findUnique({ where: { userId: req.user!.id } }),
  ]);
  res.json({
    profile,
    offer: offer ? { order: offer, expiresInSec: Math.max(0, Math.round((offer.offerExpiresAt!.getTime() - now.getTime()) / 1000)) } : null,
    active,
  });
});

courierRouter.post('/offers/:id/accept', async (req, res) => {
  await mustBeApproved(req.user!.id);
  res.json(await courierAcceptOffer(req.user!.id, String(req.params.id)));
});

courierRouter.post('/offers/:id/decline', async (req, res) => {
  await courierDeclineOffer(req.user!.id, String(req.params.id));
  res.json({ ok: true });
});

courierRouter.post('/orders/:id/picked-up', async (req, res) => {
  res.json(await courierPickedUp(req.user!.id, String(req.params.id)));
});

courierRouter.post('/orders/:id/delivered', async (req, res) => {
  res.json(await courierDelivered(req.user!.id, String(req.params.id)));
});

courierRouter.get('/history', async (req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const where = { courierId: req.user!.id, status: 'DELIVERED' as const };
  const [orders, today, week] = await Promise.all([
    prisma.order.findMany({ where, include: orderInclude, orderBy: { deliveredAt: 'desc' }, take: 50 }),
    prisma.order.aggregate({ where: { ...where, deliveredAt: { gte: startOfDay } }, _sum: { courierEarning: true }, _count: true }),
    prisma.order.aggregate({ where: { ...where, deliveredAt: { gte: weekAgo } }, _sum: { courierEarning: true }, _count: true }),
  ]);
  res.json({
    orders,
    today: { earnings: today._sum.courierEarning ?? 0, count: today._count },
    week: { earnings: week._sum.courierEarning ?? 0, count: week._count },
  });
});
