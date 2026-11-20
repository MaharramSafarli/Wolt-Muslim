import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { userFromToken } from '../middleware/auth';
import { canViewOrder, loadOrder, type FullOrder } from './orders';

let io: Server | null = null;

export function getIo(): Server {
  if (!io) throw new Error('Socket server not started');
  return io;
}

export const rooms = {
  user: (id: string) => `user:${id}`,
  order: (id: string) => `order:${id}`,
  admins: 'admins',
};

export function emitToUser(userId: string, event: string, payload: unknown) {
  io?.to(rooms.user(userId)).emit(event, payload);
}

/** Send the latest order state to everyone involved: buyer, seller, courier, admins and live trackers. */
export function broadcastOrder(order: FullOrder) {
  if (!io) return;
  const targets = [rooms.user(order.buyerId), rooms.user(order.store.ownerId), rooms.order(order.id), rooms.admins];
  if (order.courierId) targets.push(rooms.user(order.courierId));
  io.to(targets).emit('order:updated', order);
}

export async function broadcastOrderById(id: string) {
  const order = await loadOrder(id);
  if (order) broadcastOrder(order);
  return order;
}

export function startRealtime(server: HttpServer, onCourierLocation: (userId: string, data: unknown) => void) {
  io = new Server(server, { cors: { origin: '*' } });

  io.on('connection', async (socket) => {
    const token = (socket.handshake.auth?.token as string | undefined) ?? undefined;
    const user = await userFromToken(token);
    if (!user) {
      socket.disconnect(true);
      return;
    }
    socket.join(rooms.user(user.id));
    if (user.role === 'ADMIN') socket.join(rooms.admins);

    // Live tracking screen subscribes to a single order
    socket.on('order:subscribe', async (orderId: string, ack?: (ok: boolean) => void) => {
      const order = typeof orderId === 'string' ? await loadOrder(orderId) : null;
      const ok = !!order && canViewOrder(user, order);
      if (ok) socket.join(rooms.order(orderId));
      ack?.(ok);
    });
    socket.on('order:unsubscribe', (orderId: string) => socket.leave(rooms.order(orderId)));

    if (user.role === 'COURIER') {
      socket.on('courier:location', (data) => onCourierLocation(user.id, data));
    }
  });

  return io;
}
