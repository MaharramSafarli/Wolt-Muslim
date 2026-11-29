import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { pushCourierLocation, supabase } from '@halalgo/shared';

/**
 * While the courier is online, GPS goes to the server every few seconds — also with the screen
 * off (Android foreground service with a persistent notification). The server function
 * `courier_location` writes it to the courier's profile and onto their active order (which the
 * customer is watching live), updates the ETA and sends the "courier is close" notice.
 */
export const LOCATION_TASK = 'courier-location';

let uid: string | null = null;
let lastSent = 0;
async function send(loc: Location.LocationObject) {
  if (!uid) uid = (await supabase.auth.getSession()).data.session?.user.id ?? null;
  if (!uid) return;
  const now = Date.now();
  if (now - lastSent < 5000) return; // at most every 5 s
  lastSent = now;
  await pushCourierLocation(supabase, { lat: loc.coords.latitude, lng: loc.coords.longitude, heading: loc.coords.heading ?? null }).catch(() => {});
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
  uid = (await supabase.auth.getSession()).data.session?.user.id ?? null;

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
  uid = null;
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
}
