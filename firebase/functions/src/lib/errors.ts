import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { db } from './db';
import type { Role, UserDoc } from './types';

export const bad = (msg: string) => new HttpsError('failed-precondition', msg);
export const invalid = (msg: string) => new HttpsError('invalid-argument', msg);
export const notFound = (msg = 'Tapılmadı') => new HttpsError('not-found', msg);
export const denied = (msg = 'İcazə yoxdur') => new HttpsError('permission-denied', msg);

/** Ensures the caller is signed in, active and (optionally) has one of the roles. */
export async function requireUser(req: CallableRequest<unknown>, ...roles: Role[]): Promise<UserDoc & { id: string }> {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Giriş tələb olunur');
  const snap = await db.doc(`users/${req.auth.uid}`).get();
  const user = snap.data() as UserDoc | undefined;
  if (!user) throw new HttpsError('unauthenticated', 'İstifadəçi tapılmadı');
  if (user.status === 'BLOCKED') throw denied('Hesabınız bloklanıb');
  if (roles.length && !roles.includes(user.role)) throw denied();
  return { ...user, id: snap.id };
}
