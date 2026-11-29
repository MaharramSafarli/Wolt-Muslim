import { deleteApp, initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, inMemoryPersistence, initializeAuth, signOut } from 'firebase/auth';
import { phoneToEmail } from './format';

/**
 * Creates a login for someone else (a new seller) without logging the admin out:
 * it uses a temporary second Firebase connection that is thrown away afterwards.
 */
export async function createLoginForOther(options: FirebaseOptions, phone: string, password: string, emulatorHost?: string): Promise<{ uid: string } | { exists: true }> {
  const app = initializeApp(options, `admin-create-${Date.now()}`);
  try {
    const auth = initializeAuth(app, { persistence: inMemoryPersistence });
    if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
    try {
      const cred = await createUserWithEmailAndPassword(auth, phoneToEmail(phone), password);
      const uid = cred.user.uid;
      await signOut(auth);
      return { uid };
    } catch (e) {
      if ((e as { code?: string }).code === 'auth/email-already-in-use') return { exists: true };
      throw e;
    }
  } finally {
    await deleteApp(app).catch(() => {});
  }
}

export function randomPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
