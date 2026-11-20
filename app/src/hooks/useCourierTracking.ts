import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { getSocket } from '@/lib/socket';

/**
 * While the courier is online, stream GPS to the server every few seconds.
 * Buyers tracking an order see the courier move on the map in real time.
 * (Foreground tracking. Background tracking needs a dev build + expo-task-manager.)
 */
export function useCourierTracking(online: boolean) {
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!online) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Məkan icazəsi verilməyib. Sifariş almaq üçün məkan lazımdır.');
        return;
      }
      setError(null);
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 4000, distanceInterval: 10 },
        (loc) => {
          const p = { lat: loc.coords.latitude, lng: loc.coords.longitude, heading: loc.coords.heading ?? null };
          setPos(p);
          const s = getSocket();
          if (s?.connected) s.emit('courier:location', p);
          else api.post('/courier/location', p).catch(() => {});
        },
      );
      if (cancelled) sub.remove();
    })();
    // keep-alive ping so the server knows we are still online even when standing still
    const keepAlive = setInterval(async () => {
      try {
        const last = await Location.getLastKnownPositionAsync();
        if (last) getSocket()?.emit('courier:location', { lat: last.coords.latitude, lng: last.coords.longitude });
      } catch {}
    }, 60_000);
    return () => {
      cancelled = true;
      sub?.remove();
      clearInterval(keepAlive);
    };
  }, [online]);

  return { pos, error };
}
