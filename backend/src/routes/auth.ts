import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db';
import { badRequest, unauthorized } from '../lib/errors';
import { parse, phoneSchema } from '../lib/validate';
import { requireAuth, signToken } from '../middleware/auth';
import { notifyAdmins } from '../services/notify';

export const authRouter = Router();

export const publicUser = { id: true, name: true, phone: true, email: true, role: true, status: true, createdAt: true } as const;

// Buyers and couriers can register themselves. Sellers are created by an admin only.
authRouter.post('/register', async (req, res) => {
  const body = parse(
    z.object({
      name: z.string().trim().min(2),
      phone: phoneSchema,
      password: z.string().min(6, 'Şifrə ən azı 6 simvol olmalıdır'),
      role: z.enum(['BUYER', 'COURIER']).default('BUYER'),
      vehicle: z.enum(['BICYCLE', 'SCOOTER', 'CAR', 'FOOT']).optional(),
    }),
    req.body,
  );
  if (await prisma.user.findUnique({ where: { phone: body.phone } })) throw badRequest('Bu nömrə ilə hesab artıq var');

  const user = await prisma.user.create({
    data: {
      name: body.name,
      phone: body.phone,
      passwordHash: await bcrypt.hash(body.password, 10),
      role: body.role,
      status: body.role === 'COURIER' ? 'PENDING' : 'ACTIVE',
      courier: body.role === 'COURIER' ? { create: { vehicle: body.vehicle ?? 'BICYCLE' } } : undefined,
    },
    select: publicUser,
  });
  if (user.role === 'COURIER') await notifyAdmins('Yeni kuryer müraciəti', `${user.name} (${user.phone}) təsdiq gözləyir`);
  res.json({ token: signToken(user.id), user });
});

authRouter.post('/login', async (req, res) => {
  const body = parse(z.object({ phone: phoneSchema, password: z.string() }), req.body);
  const user = await prisma.user.findUnique({ where: { phone: body.phone } });
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) throw unauthorized('Nömrə və ya şifrə yanlışdır');
  if (user.status === 'BLOCKED') throw unauthorized('Hesabınız bloklanıb');
  const { passwordHash: _p, pushToken: _t, updatedAt: _u, ...safe } = user;
  res.json({ token: signToken(user.id), user: safe });
});

authRouter.get('/me', requireAuth(), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: publicUser });
  res.json(user);
});

authRouter.patch('/me', requireAuth(), async (req, res) => {
  const body = parse(z.object({ name: z.string().trim().min(2).optional(), email: z.string().email().nullable().optional() }), req.body);
  res.json(await prisma.user.update({ where: { id: req.user!.id }, data: body, select: publicUser }));
});

authRouter.post('/push-token', requireAuth(), async (req, res) => {
  const { token } = parse(z.object({ token: z.string().nullable() }), req.body);
  await prisma.user.update({ where: { id: req.user!.id }, data: { pushToken: token } });
  res.json({ ok: true });
});
