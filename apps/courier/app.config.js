const makeConfig = require('../../packages/shared/app-config');

module.exports = makeConfig({
  name: 'Halal Go Kuryer',
  slug: 'halalgo-courier',
  scheme: 'halalgo-courier',
  androidPackage: 'az.halalgo.courier',
  color: '#1DB954',
  plugins: [
    [
      'expo-location',
      {
        locationAlwaysAndWhenInUsePermission: 'Müştəri sifarişini izləyə bilsin deyə, onlayn olduğunuz müddətdə məkanınız paylaşılır.',
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
  ],
  permissions: ['ACCESS_BACKGROUND_LOCATION', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION'],
});
