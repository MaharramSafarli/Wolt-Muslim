import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { GOOGLE_MAPS_SERVER_KEY, REGION } from './lib/config';
import { invalid, requireUser } from './lib/errors';
import { autocomplete, placeLocation, reverseGeocode } from './lib/google';

/**
 * Google web-service calls go through the server so the server key never ships inside the apps.
 * (The Android apps use a separate, Android-restricted key only for drawing the map.)
 */
export const maps = onCall({ region: REGION, secrets: [GOOGLE_MAPS_SERVER_KEY] }, async (req) => {
  await requireUser(req);
  const r = z
    .discriminatedUnion('op', [
      z.object({ op: z.literal('reverse'), lat: z.number(), lng: z.number() }),
      z.object({ op: z.literal('autocomplete'), input: z.string().min(2).max(200), lat: z.number().optional(), lng: z.number().optional() }),
      z.object({ op: z.literal('place'), placeId: z.string() }),
    ])
    .safeParse(req.data);
  if (!r.success) throw invalid('Yanlış sorğu');
  const d = r.data;
  if (d.op === 'reverse') return { address: await reverseGeocode(d) };
  if (d.op === 'autocomplete') return { results: await autocomplete(d.input, d.lat != null && d.lng != null ? { lat: d.lat, lng: d.lng } : undefined) };
  return { place: await placeLocation(d.placeId) };
});
