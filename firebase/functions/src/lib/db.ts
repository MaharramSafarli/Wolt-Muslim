import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

if (!getApps().length) initializeApp();

export const db = getFirestore();
export const auth = getAuth();
export const messaging = getMessaging();
export { FieldValue, Timestamp };
