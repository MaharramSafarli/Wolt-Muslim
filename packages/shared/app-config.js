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
  // Push notifications (FCM) need google-services.json from a free Firebase project (Cloud Messaging only).
  const googleServices = path.join(ROOT, 'google-services.json');
  const pushEnabled = fs.existsSync(googleServices);

  const plugins = [
    'expo-router',
    ['expo-notifications', { color: '#009DE0', defaultChannel: 'orders' }],
    ...(o.plugins || []),
  ];
  // A local Supabase (http://192.168.x.x:54321) needs plain http; allow it only for such development builds.
  if (/^http:\/\//.test(env.SUPABASE_URL || '')) plugins.push(['expo-build-properties', { android: { usesCleartextTraffic: true } }]);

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
        permissions: ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', ...(o.permissions || [])],
        // Added by default libraries but not used by these apps
        blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE'],
        predictiveBackGestureEnabled: false,
        ...(pushEnabled ? { googleServicesFile: googleServices } : {}),
      },
      plugins,
      extra: {
        router: {},
        mapTilesUrl: env.MAP_TILES_URL || undefined,
        // The anon key is public by design (Row Level Security protects the data).
        supabase: { url: (env.SUPABASE_URL || '').trim().replace(/\/+$/, '') || undefined, anonKey: (env.SUPABASE_ANON_KEY || '').replace(/\s+/g, '') || undefined },
        pushEnabled,
        ...(env.EAS_PROJECT_ID ? { eas: { projectId: env.EAS_PROJECT_ID } } : {}),
      },
    },
  };
};
