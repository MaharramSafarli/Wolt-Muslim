import { distanceKm, type LatLng } from './geo';
import type { Order } from './types';

const roughMinutes = (km: number) => Math.max(1, Math.ceil(((km * 1.3) / 18) * 60));
const addMin = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
const later = (a: Date, b: Date) => (a > b ? a : b);
const PICKUP_BUFFER = 3;

/**
 * Best current delivery estimate. Uses the road travel time store→customer measured at checkout
 * and scales the courier's remaining straight-line distance by the same road/straight ratio.
 */
export function computeEta(o: Pick<Order, 'status' | 'store' | 'address' | 'travelMinutes' | 'acceptedAt' | 'prepMinutes' | 'courierId' | 'courierLocation' | 'estimatedDeliveryAt'>, avgPrep: number, courierPos?: LatLng | null): Date | null {
  const now = new Date();
  const store = { lat: o.store.lat, lng: o.store.lng };
  const buyer = { lat: o.address.lat, lng: o.address.lng };
  const straight = roughMinutes(distanceKm(store, buyer));
  const ratio = o.travelMinutes > 0 ? o.travelMinutes / straight : 1;
  const travel = (a: LatLng, b: LatLng) => Math.max(1, Math.round(roughMinutes(distanceKm(a, b)) * ratio));
  const pos = courierPos ?? o.courierLocation;

  switch (o.status) {
    case 'PLACED':
      return addMin(now, avgPrep + o.travelMinutes + PICKUP_BUFFER);
    case 'PREPARING':
    case 'READY': {
      const readyAt = o.status === 'READY' ? now : later(now, addMin(o.acceptedAt?.toDate() ?? now, o.prepMinutes ?? avgPrep));
      const pickup = o.courierId && pos ? later(readyAt, addMin(now, travel(pos, store))) : addMin(readyAt, PICKUP_BUFFER);
      return addMin(pickup, o.travelMinutes + 1);
    }
    case 'PICKED_UP':
      return pos ? addMin(now, travel(pos, buyer) + 1) : o.estimatedDeliveryAt?.toDate() ?? null;
    default:
      return null;
  }
}

export { roughMinutes };
