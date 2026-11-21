import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { connectAuthEmulator, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, type Firestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import { FUNCTIONS_REGION, extra } from './config';

// Exported by Firebase's React Native build (which Metro picks); its public typings omit it.
const { getReactNativePersistence } = firebaseAuth as unknown as { getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence };

const emulator = extra.emulatorHost; // e.g. "192.168.1.10" during local development

const app: FirebaseApp =
  getApps()[0] ??
  initializeApp(
    emulator && !extra.firebase?.apiKey
      ? { apiKey: 'demo-key', projectId: 'demo-halalgo', authDomain: 'demo-halalgo.firebaseapp.com', storageBucket: 'demo-halalgo.appspot.com' }
      : (extra.firebase as object),
  );

export const auth: Auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
// Long polling is more reliable than WebChannel streaming on mobile networks.
export const db: Firestore = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
export const functions: Functions = getFunctions(app, FUNCTIONS_REGION);
export const storage: FirebaseStorage = getStorage(app);

if (emulator) {
  connectAuthEmulator(auth, `http://${emulator}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, emulator, 8080);
  connectFunctionsEmulator(functions, emulator, 5001);
  connectStorageEmulator(storage, emulator, 9199);
}

/** Calls a Cloud Function and returns its data. Error messages from the server are in Azerbaijani. */
export async function call<T = unknown>(name: string, data?: unknown): Promise<T> {
  try {
    const r = await httpsCallable(functions, name)(data);
    return r.data as T;
  } catch (e) {
    const err = e as { code?: string; message?: string };
    if (err.code === 'functions/unavailable' || (err.code === 'functions/internal' && !err.message)) {
      throw new Error('Serverə qoşulmaq mümkün olmadı. İnternet bağlantınızı yoxlayın.');
    }
    throw new Error(err.message || 'Xəta baş verdi');
  }
}
