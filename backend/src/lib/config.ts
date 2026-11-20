import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? 'dev-secret',
  publicUrl: process.env.PUBLIC_URL ?? 'http://localhost:4000',
  timezone: 'Asia/Baku',
  // Courier dispatch
  offerTimeoutSec: 30,
  courierOnlineStaleMin: 5, // courier considered offline if no GPS ping in this time
  // ETA
  courierSpeedKmh: 18,
  pickupBufferMin: 3,
  arrivingDistanceKm: 0.3,
  // Delivery fee: base fee + per km beyond the included distance
  feeIncludedKm: 2,
  feePerKm: 50, // qəpik
};
