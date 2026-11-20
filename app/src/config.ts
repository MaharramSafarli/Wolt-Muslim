import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * App-wide configuration. Change the brand name here when it is decided.
 * (Also update "name" in app.json.)
 */
export const APP_NAME = 'Halal Go';

/** Contact channels shown on the "Become a partner" page. */
export const PARTNER_CONTACT = {
  phone: '+994500000000',
  whatsapp: '994500000000',
  email: 'partners@example.az',
};

/**
 * Map provider. Only 'osm' (OpenStreetMap via Leaflet) is implemented now.
 * To switch to Google later, add a Google implementation in src/components/map/
 * and select it here; no screen code needs to change.
 */
export const MAP_PROVIDER: 'osm' | 'google' = 'osm';

/**
 * Map tiles. The public OSM tile server is fine for development/testing; for production
 * use a tile provider (e.g. MapTiler, Stadia, Carto) to respect the OSM usage policy.
 */
export const TILE_URL = process.env.EXPO_PUBLIC_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION = '© OpenStreetMap';

function defaultApiUrl() {
  if (Platform.OS === 'web') return 'http://localhost:4000';
  // In development on a phone, reach the API on the same machine that runs Metro
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:4000`;
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? defaultApiUrl();

/** Fallback map center: Baku */
export const DEFAULT_LOCATION = { lat: 40.4093, lng: 49.8671 };
