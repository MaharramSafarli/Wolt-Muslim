import type { Order, Prisma } from '@prisma/client';
import { prisma } from '../lib/db';
import type { AuthUser } from '../middleware/auth';

export const orderInclude = {
  items: true,
  store: {
    select: { id: true, name: true, logoUrl: true, address: true, lat: true, lng: true, phone: true, ownerId: true },
  },
  buyer: { select: { id: true, name: true, phone: true } },
  courier: {
    select: {
      id: true,
      name: true,
      phone: true,
      courier: { select: { lat: true, lng: true, heading: true, vehicle: true, lastSeenAt: true } },
    },
  },
} satisfies Prisma.OrderInclude;

export type FullOrder = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export const ACTIVE_STATUSES = ['PLACED', 'PREPARING', 'READY', 'PICKED_UP'] as const;

export function loadOrder(id: string) {
  return prisma.order.findUnique({ where: { id }, include: orderInclude });
}

export function canViewOrder(
  user: AuthUser,
  order: Pick<Order, 'buyerId' | 'courierId' | 'offeredCourierId'> & { store: { ownerId: string } },
): boolean {
  switch (user.role) {
    case 'ADMIN':
      return true;
    case 'BUYER':
      return order.buyerId === user.id;
    case 'SELLER':
      return order.store.ownerId === user.id;
    case 'COURIER':
      return order.courierId === user.id || order.offeredCourierId === user.id;
  }
}
