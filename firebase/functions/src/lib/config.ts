import { defineSecret } from 'firebase-functions/params';

/** Server-side Google Maps key (Routes, Geocoding, Places APIs). Set with: firebase functions:secrets:set GOOGLE_MAPS_SERVER_KEY */
export const GOOGLE_MAPS_SERVER_KEY = defineSecret('GOOGLE_MAPS_SERVER_KEY');

export const REGION = 'europe-west1';

export const cfg = {
  timezone: 'Asia/Baku',
  courierSpeedKmh: 18,
  pickupBufferMin: 3,
  arrivingDistanceKm: 0.3,
  feeIncludedKm: 2,
  feePerKm: 50, // qəpik per km after the included distance
  minCourierEarning: 150,
  notifyCouriersCount: 5, // nearest online couriers pinged about a new order
  courierSearchRadiusKm: 15,
  courierStaleMin: 5,
};
