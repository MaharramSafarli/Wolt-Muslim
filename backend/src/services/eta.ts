import { config } from '../lib/config';
import { distanceKm, travelMinutes } from '../lib/geo';
import type { FullOrder } from './orders';

const addMin = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
const later = (a: Date, b: Date) => (a > b ? a : b);

/** Best current estimate of when the order reaches the buyer. */
export function computeEta(order: FullOrder, avgPrepMinutes = 15): Date | null {
  const now = new Date();
  const { store } = order;
  const storeToBuyer = travelMinutes(distanceKm(store.lat, store.lng, order.lat, order.lng));
  const pos = order.courier?.courier;
  const courierToStore =
    pos?.lat != null && pos?.lng != null ? travelMinutes(distanceKm(pos.lat, pos.lng, store.lat, store.lng)) : 5;

  switch (order.status) {
    case 'PLACED':
      return addMin(now, avgPrepMinutes + storeToBuyer + config.pickupBufferMin);
    case 'PREPARING':
    case 'READY': {
      const readyAt =
        order.status === 'READY'
          ? now
          : later(now, addMin(order.acceptedAt ?? now, order.prepMinutes ?? avgPrepMinutes));
      const pickup = order.courierId ? later(readyAt, addMin(now, courierToStore)) : addMin(readyAt, config.pickupBufferMin);
      return addMin(pickup, storeToBuyer + 1);
    }
    case 'PICKED_UP': {
      if (pos?.lat == null || pos?.lng == null) return order.estimatedDeliveryAt;
      return addMin(now, travelMinutes(distanceKm(pos.lat, pos.lng, order.lat, order.lng)) + 1);
    }
    default:
      return null;
  }
}
