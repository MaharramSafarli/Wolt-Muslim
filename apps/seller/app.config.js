const makeConfig = require('../../packages/shared/app-config');

module.exports = makeConfig({
  name: 'Halal Go Biznes',
  slug: 'halalgo-seller',
  scheme: 'halalgo-seller',
  androidPackage: 'az.halalgo.biznes',
  color: '#202125',
  plugins: [
    ['expo-location', { locationWhenInUsePermission: 'Məkanın yerini xəritədə qeyd etmək üçün lazımdır.' }],
    ['expo-image-picker', { photosPermission: 'Məhsul şəkillərini yükləmək üçün qalereyaya giriş lazımdır.' }],
  ],
});
