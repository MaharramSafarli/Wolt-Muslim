import { logger } from 'firebase-functions';
import { GOOGLE_MAPS_SERVER_KEY } from './config';
import { distanceKm, roughMinutes } from './geo';
import type { LatLng } from './types';

function key(): string | null {
  try {
    return GOOGLE_MAPS_SERVER_KEY.value() || null;
  } catch {
    return null;
  }
}

/** Road travel time + polyline via Google Routes API, falling back to a straight-line estimate. */
export async function route(from: LatLng, to: LatLng): Promise<{ minutes: number; polyline: string | null }> {
  const k = key();
  const fallback = { minutes: roughMinutes(distanceKm(from, to)), polyline: null };
  if (!k) return fallback;
  try {
    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': k,
        'X-Goog-FieldMask': 'routes.duration,routes.polyline.encodedPolyline',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
        destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
      }),
    });
    const data = (await res.json()) as { routes?: { duration?: string; polyline?: { encodedPolyline?: string } }[] };
    const r = data.routes?.[0];
    if (!r?.duration) return fallback;
    return { minutes: Math.max(1, Math.ceil(parseInt(r.duration, 10) / 60)), polyline: r.polyline?.encodedPolyline ?? null };
  } catch (e) {
    logger.warn('Routes API failed', e);
    return fallback;
  }
}

export async function reverseGeocode(p: LatLng): Promise<string | null> {
  const k = key();
  if (!k) return null;
  const r = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${p.lat},${p.lng}&language=az&key=${k}`);
  const d = (await r.json()) as { results?: { formatted_address: string }[] };
  return d.results?.[0]?.formatted_address?.replace(/, Azərbaycan$/, '') ?? null;
}

export async function autocomplete(input: string, near?: LatLng): Promise<{ placeId: string; text: string; secondary: string }[]> {
  const k = key();
  if (!k) return [];
  const r = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': k },
    body: JSON.stringify({
      input,
      languageCode: 'az',
      includedRegionCodes: ['az'],
      ...(near ? { locationBias: { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: 30000 } } } : {}),
    }),
  });
  const d = (await r.json()) as {
    suggestions?: { placePrediction?: { placeId: string; structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } }; text?: { text: string } } }[];
  };
  return (d.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p): p is NonNullable<typeof p> => !!p)
    .map((p) => ({ placeId: p.placeId, text: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '', secondary: p.structuredFormat?.secondaryText?.text ?? '' }));
}

export async function placeLocation(placeId: string): Promise<(LatLng & { address: string }) | null> {
  const k = key();
  if (!k) return null;
  const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=az`, {
    headers: { 'X-Goog-Api-Key': k, 'X-Goog-FieldMask': 'location,formattedAddress,displayName' },
  });
  const d = (await r.json()) as { location?: { latitude: number; longitude: number }; formattedAddress?: string };
  if (!d.location) return null;
  return { lat: d.location.latitude, lng: d.location.longitude, address: (d.formattedAddress ?? '').replace(/, Azərbaycan$/, '') };
}
