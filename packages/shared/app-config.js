/**
 * Shared Expo config for the three Android apps.
 * Values come from environment variables or a `.env` file in the repository root (see .env.example).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');

function loadRootEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

/**
 * @param {object} o
 * @param {string} o.name        Name under the icon
 * @param {string} o.slug
 * @param {string} o.androidPackage
 * @param {string} o.scheme
 * @param {string} o.color       Adaptive icon background
 * @param {any[]} [o.plugins]
 * @param {string[]} [o.permissions]
 */
module.exports = function makeConfig(o) {
  loadRootEnv();
  const env = process.env;
  const googleServices = env.GOOGLE_SERVICES_JSON || path.join(ROOT, 'google-services.json');
  const emulatorHost = env.FIREBASE_EMULATOR_HOST || undefined;

  const plugins = [
    'expo-router',
    ['react-native-maps', { androidGoogleMapsApiKey: env.GOOGLE_MAPS_ANDROID_KEY || '' }],
    ['expo-notifications', { color: '#009DE0', defaultChannel: 'orders' }],
    ...(o.plugins || []),
  ];
  // Local emulator runs over plain http; allow it only for such development builds.
  if (emulatorHost) plugins.push(['expo-build-properties', { android: { usesCleartextTraffic: true } }]);

  return {
    expo: {
      name: o.name,
      slug: o.slug,
      scheme: o.scheme,
      version: '1.0.0',
      orientation: 'portrait',
      icon: './assets/icon.png',
      platforms: ['android'],
      android: {
        package: o.androidPackage,
        versionCode: Number(env.ANDROID_VERSION_CODE || 1),
        adaptiveIcon: {
          backgroundColor: o.color,
          foregroundImage: './assets/android-icon-foreground.png',
          backgroundImage: './assets/android-icon-background.png',
          monochromeImage: './assets/android-icon-monochrome.png',
        },
        // Needed for Firebase Cloud Messaging (push). Download from Firebase console.
        ...(fs.existsSync(googleServices) ? { googleServicesFile: googleServices } : {}),
        permissions: ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', ...(o.permissions || [])],
        // Added by default libraries but not used by these apps
        blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE'],
        predictiveBackGestureEnabled: false,
      },
      plugins,
      extra: {
        router: {},
        emulatorHost,
        firebase: {
          apiKey: env.FIREBASE_API_KEY,
          authDomain: env.FIREBASE_AUTH_DOMAIN,
          projectId: env.FIREBASE_PROJECT_ID,
          storageBucket: env.FIREBASE_STORAGE_BUCKET,
          messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID,
          appId: env.FIREBASE_APP_ID,
        },
        ...(env.EAS_PROJECT_ID ? { eas: { projectId: env.EAS_PROJECT_ID } } : {}),
      },
    },
  };
};
