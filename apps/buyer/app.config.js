const makeConfig = require('../../packages/shared/app-config');

module.exports = makeConfig({
  name: 'Halal Go',
  slug: 'halalgo-buyer',
  scheme: 'halalgo',
  androidPackage: 'az.halalgo.buyer',
  color: '#009DE0',
  plugins: [['expo-location', { locationWhenInUsePermission: 'Çatdırılma ünvanını təyin etmək üçün məkanınız lazımdır.' }]],
});
