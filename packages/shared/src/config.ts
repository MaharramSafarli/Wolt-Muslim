import Constants from 'expo-constants';

/** Brand name: change here when the name is decided (also update each app's app.config.ts). */
export const BRAND = 'Halal Go';

/** Contact channels shown on the "Become a partner" page. */
export const PARTNER_CONTACT = {
  phone: '+994500000000',
  whatsapp: '994500000000',
  email: 'partners@example.az',
};

export const DEFAULT_LOCATION = { lat: 40.4093, lng: 49.8671 }; // Baku

export const FUNCTIONS_REGION = 'europe-west1';

interface Extra {
  mapTilesUrl?: string;
  cloudinary?: { cloudName?: string; uploadPreset?: string };
  firebase?: { apiKey?: string; authDomain?: string; projectId?: string; storageBucket?: string; messagingSenderId?: string; appId?: string };
  emulatorHost?: string;
}

/** Firebase settings are injected at build time from environment variables (see app.config.ts). */
export const extra = (Constants.expoConfig?.extra ?? {}) as Extra;
export const isFirebaseConfigured = !!(extra.firebase?.apiKey && extra.firebase?.projectId) || !!extra.emulatorHost;

/**
 * Map tiles. Default: OpenStreetMap (free, fine for testing and light use).
 * For more traffic, set MAP_TILES_URL to a free-tier provider such as MapTiler
 * (e.g. https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=YOUR_KEY).
 */
export const TILE_URL = extra.mapTilesUrl || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION = '© OpenStreetMap';

/** Photo uploads (free Cloudinary account). Without it, stores show colourful placeholders. */
export const CLOUDINARY = extra.cloudinary?.cloudName && extra.cloudinary?.uploadPreset ? (extra.cloudinary as { cloudName: string; uploadPreset: string }) : null;
