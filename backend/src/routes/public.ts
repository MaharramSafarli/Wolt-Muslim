import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { notFound } from '../lib/errors';
import { deliveryFee, distanceKm, estimateRange } from '../lib/geo';
import { isOpenNow } from '../lib/time';
import { parse, phoneSchema } from '../lib/validate';
import { notifyAdmins } from '../services/notify';
import type { Store } from '@prisma/client';

export const publicRouter = Router();

const BAKU = { lat: 40.4093, lng: 49.8671 };

export function storeCard(s: Store, lat: number, lng: number) {
  const km = distanceKm(lat, lng, s.lat, s.lng);
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    type: s.type,
    tags: s.tags,
    logoUrl: s.logoUrl,
    coverUrl: s.coverUrl,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    phone: s.phone,
    rating: s.rating,
    ratingCount: s.ratingCount,
    minOrder: s.minOrder,
    opensAt: s.opensAt,
    closesAt: s.closesAt,
    distanceKm: Math.round(km * 10) / 10,
    deliveryFee: deliveryFee(s.deliveryFee, km),
    etaRange: estimateRange(s.avgPrepMinutes, km),
    isOpenNow: isOpenNow(s),
    delivers: km <= s.deliveryRadiusKm,
  };
}

const coords = (q: Record<string, unknown>) => {
  const lat = Number(q.lat);
  const lng = Number(q.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0) ? { lat, lng } : BAKU;
};

// Discovery list: restaurants or stores near the buyer
publicRouter.get('/stores', async (req, res) => {
  const { lat, lng } = coords(req.query);
  const type = req.query.type === 'STORE' || req.query.type === 'RESTAURANT' ? req.query.type : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const tag = typeof req.query.tag === 'string' ? req.query.tag : '';

  const stores = await prisma.store.findMany({
    where: {
      isActive: true,
      type,
      ...(tag ? { tags: { has: tag } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
              { tags: { has: q } },
              { products: { some: { name: { contains: q, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    },
  });
  const cards = stores
    .map((s) => storeCard(s, lat, lng))
    .filter((s) => s.delivers || q)
    .sort((a, b) => Number(b.isOpenNow) - Number(a.isOpenNow) || a.distanceKm - b.distanceKm);
  res.json(cards);
});

// Category chips shown on the home screen
publicRouter.get('/tags', async (_req, res) => {
  const stores = await prisma.store.findMany({ where: { isActive: true }, select: { tags: true } });
  const counts = new Map<string, number>();
  stores.flatMap((s) => s.tags).forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
  res.json([...counts.entries()].sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count })));
});

publicRouter.get('/stores/:id', async (req, res) => {
  const { lat, lng } = coords(req.query);
  const store = await prisma.store.findFirst({
    where: { id: req.params.id, isActive: true },
    include: {
      categories: {
        orderBy: { sort: 'asc' },
        include: { products: { orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }] } },
      },
    },
  });
  if (!store) throw notFound('Məkan tapılmadı');
  res.json({
    ...storeCard(store, lat, lng),
    categories: store.categories.filter((c) => c.products.length > 0),
  });
});

// "Become a partner" contact form
publicRouter.post('/partner-applications', async (req, res) => {
  const body = parse(
    z.object({
      businessName: z.string().trim().min(2),
      contactName: z.string().trim().min(2),
      phone: phoneSchema,
      email: z.string().email().optional().or(z.literal('').transform(() => undefined)),
      address: z.string().trim().min(3),
      category: z.string().trim().min(2),
      message: z.string().trim().max(2000).optional(),
    }),
    req.body,
  );
  const app = await prisma.sellerApplication.create({ data: body });
  await notifyAdmins('Yeni tərəfdaş müraciəti', `${app.businessName} — ${app.contactName}, ${app.phone}`);
  res.json({ ok: true, id: app.id });
});

publicRouter.post('/promo/validate', async (req, res) => {
  const { code, subtotal } = parse(z.object({ code: z.string().trim(), subtotal: z.number().int().nonnegative() }), req.body);
  res.json(await checkPromo(code, subtotal));
});

export async function checkPromo(code: string, subtotal: number) {
  const promo = await prisma.promoCode.findUnique({ where: { code: code.toUpperCase() } });
  if (!promo || !promo.isActive || (promo.expiresAt && promo.expiresAt < new Date())) {
    return { valid: false as const, message: 'Promo kod etibarlı deyil' };
  }
  if (subtotal < promo.minSubtotal) {
    return { valid: false as const, message: `Minimum sifariş ${(promo.minSubtotal / 100).toFixed(2)} ₼` };
  }
  const discount = Math.min(subtotal, promo.percentOff ? Math.round((subtotal * promo.percentOff) / 100) : promo.amountOff ?? 0);
  return { valid: true as const, code: promo.code, discount };
}
