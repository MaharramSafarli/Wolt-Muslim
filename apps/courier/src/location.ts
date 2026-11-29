import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db, pushCourierLocation, type Order } from '@halalgo/shared';

/**
 * While the courier is online, GPS goes to Firestore every few seconds — also with the screen
 * off (Android foreground service with a persistent notification). It is written to the
 * courier's profile and onto their active order, which the customer is watching live.
 */
export const LOCATION_TASK = 'courier-location';

let active: (Order & { id: string })[] = [];
let unsubActive: (() => void) | null = null;

function watchActiveOrders(uid: string) {
  unsubActive?.();
  unsubActive = onSnapshot(
    query(collection(db, 'orders'), where('courierId', '==', uid), where('status', 'in', ['PREPARING', 'READY', 'PICKED_UP'])),
    (s) => (active = s.docs.map((d) => ({ id: d.id, ...(d.data() as Order) }))),
    () => {},
  );
}

let lastSent = 0;
async function send(loc: Location.LocationObject) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const now = Date.now();
  if (now - lastSent < 5000) return; // at most every 5 s (keeps within the free Firestore quota)
  lastSent = now;
  if (!unsubActive) watchActiveOrders(uid);
  await pushCourierLocation(db, uid, { lat: loc.coords.latitude, lng: loc.coords.longitude, heading: loc.coords.heading ?? null }, active).catch(() => {});
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  await send(data.locations[data.locations.length - 1]);
});

let foregroundSub: Location.LocationSubscription | null = null;

/** Returns a note for the courier if tracking is limited, otherwise null. */
export async function startTracking(): Promise<string | null> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return 'Məkan icazəsi verilməyib. Sifariş almaq üçün məkan lazımdır.';
  const uid = auth.currentUser?.uid;
  if (uid) watchActiveOrders(uid);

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
  foregroundSub?.remove();
  foregroundSub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 15 }, send);
  return 'Ekran bağlı olanda da işləməsi üçün məkan icazəsində "Həmişə icazə ver" seçin.';
}

export async function stopTracking() {
  foregroundSub?.remove();
  foregroundSub = null;
  unsubActive?.();
  unsubActive = null;
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
}
