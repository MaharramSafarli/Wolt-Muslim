import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db } from '@halalgo/shared';

/**
 * While the courier is online, GPS is sent to Firestore every few seconds — also with the
 * screen off (Android foreground service with a persistent notification).
 * A Cloud Function copies it onto the courier's active orders for live tracking.
 */
export const LOCATION_TASK = 'courier-location';

let lastSent = 0;
async function send(loc: Location.LocationObject) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const now = Date.now();
  if (now - lastSent < 4000) return; // at most every 4 s
  lastSent = now;
  await updateDoc(doc(db, 'couriers', uid), {
    lat: loc.coords.latitude,
    lng: loc.coords.longitude,
    heading: loc.coords.heading ?? null,
    lastSeenAt: serverTimestamp(),
  }).catch(() => {});
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  await send(data.locations[data.locations.length - 1]);
});

let foregroundSub: Location.LocationSubscription | null = null;

/** Returns an error message if location can't be shared, otherwise null. */
export async function startTracking(): Promise<string | null> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return 'Məkan icazəsi verilməyib. Sifariş almaq üçün məkan lazımdır.';

  const first = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
  if (first) {
    lastSent = 0;
    await send(first);
  }

  const bg = await Location.requestBackgroundPermissionsAsync().catch(() => ({ status: 'denied' as const }));
  if (bg.status === 'granted') {
    if (!(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false))) {
      await Location.startLocationUpdatesAsync(LOCATION_TASK, {
        accuracy: Location.Accuracy.High,
        timeInterval: 5000,
        distanceInterval: 15,
        foregroundService: {
          notificationTitle: 'Onlaynsınız',
          notificationBody: 'Məkanınız aktiv sifarişlər üçün paylaşılır',
          notificationColor: '#009DE0',
        },
      });
    }
    return null;
  }
  // No "Allow all the time": track only while the app is open
  foregroundSub?.remove();
  foregroundSub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 15 }, send);
  return 'Ekran bağlı olanda da işləməsi üçün məkan icazəsində "Həmişə icazə ver" seçin.';
}

export async function stopTracking() {
  foregroundSub?.remove();
  foregroundSub = null;
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
}
