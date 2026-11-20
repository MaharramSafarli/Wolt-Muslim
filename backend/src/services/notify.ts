import { prisma } from '../lib/db';
import { emitToUser } from './realtime';

/**
 * Stores a notification, pushes it live over the socket, and sends a phone push
 * notification through Expo if the user registered a push token.
 */
export async function notify(userId: string, title: string, body: string, orderId?: string) {
  const n = await prisma.notification.create({ data: { userId, title, body, orderId } });
  emitToUser(userId, 'notification', n);

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { pushToken: true } });
  if (user?.pushToken?.startsWith('ExponentPushToken')) {
    fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ to: user.pushToken, title, body, sound: 'default', data: { orderId } }),
    }).catch((e) => console.warn('push failed', e?.message));
  }
  return n;
}

export async function notifyAdmins(title: string, body: string) {
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
  await Promise.all(admins.map((a) => notify(a.id, title, body)));
}
