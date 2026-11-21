import { randomBytes } from 'crypto';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { REGION } from './lib/config';
import { FieldValue, auth, db } from './lib/db';
import { bad, invalid, requireUser } from './lib/errors';
import { notify, notifyAdmins } from './lib/notify';
import { phoneToEmail, phoneSchema } from './lib/phone';

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw invalid(`${r.error.issues[0].path.join('.')}: ${r.error.issues[0].message}`);
  return r.data;
}

/**
 * Sellers cannot sign up. After talking to a business that applied ("Tərəfdaş ol"),
 * the admin creates the seller's login and store here and sends them the password.
 */
export const createSeller = onCall({ region: REGION }, async (req) => {
  await requireUser(req, 'ADMIN');
  const d = parse(
    z.object({
      applicationId: z.string().optional(),
      ownerName: z.string().trim().min(2),
      phone: phoneSchema,
      password: z.string().min(6).optional(),
      storeName: z.string().trim().min(2),
      type: z.enum(['RESTAURANT', 'STORE']).default('RESTAURANT'),
      tags: z.array(z.string().trim().min(1)).max(8).default([]),
      address: z.string().trim().min(3),
      lat: z.number(),
      lng: z.number(),
      deliveryFee: z.number().int().min(0).default(199),
      minOrder: z.number().int().min(0).default(500),
    }),
    req.data,
  );
  const password = d.password ?? randomBytes(4).toString('hex');
  const email = phoneToEmail(d.phone);

  let uid: string;
  let tempPassword: string | null = d.password ? null : password;
  try {
    const existing = await auth.getUserByEmail(email);
    const role = (await db.doc(`users/${existing.uid}`).get()).get('role');
    if (role !== 'SELLER') throw bad('Bu nömrə başqa rolda istifadə olunur');
    uid = existing.uid;
    tempPassword = null; // existing seller keeps their password
  } catch (e) {
    if ((e as { code?: string }).code !== 'auth/user-not-found') throw e;
    uid = (await auth.createUser({ email, password, displayName: d.ownerName })).uid;
    await db.doc(`users/${uid}`).set({ name: d.ownerName, phone: d.phone, role: 'SELLER', status: 'ACTIVE', createdAt: FieldValue.serverTimestamp() });
  }

  const storeRef = await db.collection('stores').add({
    ownerId: uid,
    name: d.storeName,
    description: '',
    type: d.type,
    tags: d.tags,
    logoUrl: null,
    coverUrl: null,
    phone: d.phone,
    address: d.address,
    lat: d.lat,
    lng: d.lng,
    deliveryFee: d.deliveryFee,
    minOrder: d.minOrder,
    avgPrepMinutes: 15,
    deliveryRadiusKm: 8,
    opensAt: '09:00',
    closesAt: '23:00',
    isOpen: false, // the seller opens it once the menu is ready
    isActive: true,
    rating: 0,
    ratingCount: 0,
    createdAt: FieldValue.serverTimestamp(),
  });
  if (d.applicationId) {
    await db.doc(`partnerApplications/${d.applicationId}`).update({ status: 'APPROVED', storeId: storeRef.id, updatedAt: FieldValue.serverTimestamp() });
  }
  return { uid, storeId: storeRef.id, phone: d.phone, tempPassword };
});

/** Approve / block users. Approving a courier lets them start taking orders. */
export const setUserStatus = onCall({ region: REGION }, async (req) => {
  await requireUser(req, 'ADMIN');
  const { uid, status } = parse(z.object({ uid: z.string(), status: z.enum(['ACTIVE', 'PENDING', 'BLOCKED']) }), req.data);
  const ref = db.doc(`users/${uid}`);
  const before = (await ref.get()).data();
  if (!before) throw bad('İstifadəçi tapılmadı');
  if (before.role === 'ADMIN') throw bad('Admin hesabını dəyişmək olmaz');
  await ref.update({ status });
  await auth.updateUser(uid, { disabled: status === 'BLOCKED' });
  if (before.role === 'COURIER') {
    if (status === 'BLOCKED') await db.doc(`couriers/${uid}`).update({ isOnline: false });
    if (before.status === 'PENDING' && status === 'ACTIVE') await notify(uid, 'Hesabınız təsdiqləndi', 'İndi onlayn olub sifariş qəbul edə bilərsiniz.');
  }
  return { ok: true };
});

export const onUserCreated = onDocumentCreated({ document: 'users/{uid}', region: REGION }, async (event) => {
  const u = event.data?.data();
  if (u?.role === 'COURIER') await notifyAdmins('Yeni kuryer müraciəti', `${u.name} (${u.phone}) təsdiq gözləyir`);
});

export const onPartnerApplication = onDocumentCreated({ document: 'partnerApplications/{id}', region: REGION }, async (event) => {
  const a = event.data?.data();
  if (a) await notifyAdmins('Yeni tərəfdaş müraciəti', `${a.businessName} — ${a.contactName}, ${a.phone}`);
});
