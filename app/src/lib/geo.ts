import * as Location from 'expo-location';

export async function getDeviceLocation(): Promise<{ lat: number; lng: number } | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: p.coords.latitude, lng: p.coords.longitude };
  } catch {
    return null;
  }
}

/** Street name for a point, from OpenStreetMap Nominatim (swap for Google Geocoding later). */
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=az&zoom=18`,
      { headers: { Accept: 'application/json' } },
    );
    const d = await r.json();
    const a = d.address ?? {};
    const street = [a.road ?? a.pedestrian ?? a.neighbourhood, a.house_number].filter(Boolean).join(' ');
    const city = a.city ?? a.town ?? a.village;
    return [street, city].filter(Boolean).join(', ') || d.display_name || null;
  } catch {
    return null;
  }
}
