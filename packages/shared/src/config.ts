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
  firebase?: { apiKey?: string; authDomain?: string; projectId?: string; storageBucket?: string; messagingSenderId?: string; appId?: string };
  emulatorHost?: string;
}

/** Firebase settings are injected at build time from environment variables (see app.config.ts). */
export const extra = (Constants.expoConfig?.extra ?? {}) as Extra;
export const isFirebaseConfigured = !!(extra.firebase?.apiKey && extra.firebase?.projectId) || !!extra.emulatorHost;
