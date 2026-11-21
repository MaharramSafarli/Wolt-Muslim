import { logger } from 'firebase-functions';
import { FieldValue, db, messaging } from './db';

/**
 * Saves a notification (the app shows it live and in the list) and sends a phone push.
 * Supports native FCM tokens (release builds) and Expo push tokens (Expo Go during development).
 */
export async function notify(userId: string, title: string, body: string, orderId?: string) {
  await db.collection(`users/${userId}/notifications`).add({
    title,
    body,
    orderId: orderId ?? null,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
  });
  const user = await db.doc(`users/${userId}`).get();
  const token = user.get('pushToken') as string | undefined;
  if (!token) return;
  try {
    if (token.startsWith('ExponentPushToken')) {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: token, title, body, sound: 'default', channelId: 'orders', data: { orderId } }),
      });
    } else {
      await messaging.send({
        token,
        notification: { title, body },
        data: orderId ? { orderId } : {},
        android: { priority: 'high', notification: { channelId: 'orders', sound: 'default' } },
      });
    }
  } catch (e) {
    logger.warn('push failed', { userId, error: (e as Error).message });
    if ((e as { code?: string }).code === 'messaging/registration-token-not-registered') {
      await db.doc(`users/${userId}`).update({ pushToken: null });
    }
  }
}

export async function notifyAdmins(title: string, body: string) {
  const admins = await db.collection('users').where('role', '==', 'ADMIN').get();
  await Promise.all(admins.docs.map((a) => notify(a.id, title, body)));
}
