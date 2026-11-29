/**
 * Free map services (no API key, no card):
 *  - Routes: OSRM public server (router.project-osrm.org)
 *  - Address from a point: OpenStreetMap Nominatim
 *  - Address search: Photon (photon.komoot.io), limited to Azerbaijan
 * These public servers are for light use; for heavy traffic later switch to a paid/self-hosted
 * provider here — the rest of the app does not change.
 */
import { distanceKm, type LatLng } from './geo';

const UA = 'HalalGo/1.0 (delivery app)';
const AZ_BBOX = '44.76,38.39,50.63,41.92';

async function getJson<T>(url: string, ms = 6000): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

const roughMinutes = (km: number) => Math.max(1, Math.ceil(((km * 1.3) / 18) * 60));

/** Road travel time (minutes, at courier pace) + encoded polyline; falls back to a straight-line estimate. */
export async function route(from: LatLng, to: LatLng): Promise<{ minutes: number; polyline: string | null }> {
  const fallback = { minutes: roughMinutes(distanceKm(from, to)), polyline: null };
  try {
    const d = await getJson<{ routes?: { duration: number; distance: number; geometry: string }[] }>(
      `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=polyline`,
    );
    const r = d.routes?.[0];
    if (!r) return fallback;
    // OSRM's car times are optimistic in city traffic; use the slower of car time and courier pace on that road distance.
    const minutes = Math.max(Math.ceil(r.duration / 60), Math.ceil((r.distance / 1000 / 18) * 60));
    return { minutes: Math.max(1, minutes), polyline: r.geometry };
  } catch {
    return fallback;
  }
}

export async function reverseGeocode(p: LatLng): Promise<string | null> {
  try {
    const d = await getJson<{ address?: Record<string, string>; display_name?: string }>(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${p.lat}&lon=${p.lng}&accept-language=az&zoom=18`,
    );
    const a = d.address ?? {};
    const street = [a.road ?? a.pedestrian ?? a.neighbourhood ?? a.suburb, a.house_number].filter(Boolean).join(' ');
    const city = a.city ?? a.town ?? a.village;
    return [street, city].filter(Boolean).join(', ') || d.display_name || null;
  } catch {
    return null;
  }
}

export interface PlaceResult {
  id: string;
  text: string;
  secondary: string;
  lat: number;
  lng: number;
}

export async function searchPlaces(q: string, near?: LatLng): Promise<PlaceResult[]> {
  try {
    const bias = near ? `&lat=${near.lat}&lon=${near.lng}` : '';
    const d = await getJson<{ features?: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[] }>(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&bbox=${AZ_BBOX}${bias}`,
    );
    return (d.features ?? []).map((f, i) => {
      const p = f.properties;
      const main = [p.name ?? p.street, p.housenumber].filter(Boolean).join(' ') || p.street || p.city || '';
      const secondary = [p.street && p.name ? p.street : null, p.district, p.city].filter(Boolean).join(', ');
      return { id: `${p.osm_id ?? i}`, text: main, secondary, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
    });
  } catch {
    return [];
  }
}
