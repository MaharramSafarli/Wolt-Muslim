import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { connectAuthEmulator, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, type Firestore } from 'firebase/firestore';
import { extra } from './config';

// Exported by Firebase's React Native build (which Metro picks); its public typings omit it.
const { getReactNativePersistence } = firebaseAuth as unknown as { getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence };

export const emulatorHost = extra.emulatorHost; // e.g. "192.168.1.10" for local development

/** Free Spark plan: only Authentication + Firestore are used. */
export const firebaseOptions: FirebaseOptions =
  emulatorHost && !extra.firebase?.apiKey
    ? { apiKey: 'demo-key', projectId: 'demo-halalgo', authDomain: 'demo-halalgo.firebaseapp.com' }
    : (extra.firebase as FirebaseOptions);

const app: FirebaseApp = getApps()[0] ?? initializeApp(firebaseOptions);

export const auth: Auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
// Long polling is more reliable than WebChannel streaming on mobile networks.
export const db: Firestore = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });

if (emulatorHost) {
  connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHost, 8080);
}

/** Readable Azerbaijani message for any error (Firestore permission errors etc.). */
export function errorMessage(e: unknown): string {
  const err = e as { code?: string; message?: string; name?: string };
  if (err?.name === 'OpError' || (err?.message && !err.code)) return err.message!;
  switch (err?.code) {
    case 'permission-denied':
      return 'Bu əməliyyata icazə yoxdur (vəziyyət dəyişmiş ola bilər). Yeniləyib yenidən cəhd edin.';
    case 'unavailable':
      return 'İnternet bağlantısı yoxdur. Yenidən cəhd edin.';
    case 'aborted':
      return 'Başqa dəyişiklik eyni vaxtda edildi. Yenidən cəhd edin.';
    default:
      return err?.message || 'Xəta baş verdi';
  }
}
