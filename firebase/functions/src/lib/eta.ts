import { cfg } from './config';
import { distanceKm, roughMinutes } from './geo';
import type { LatLng, OrderDoc } from './types';

const addMin = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
const later = (a: Date, b: Date) => (a > b ? a : b);

/**
 * Best current delivery estimate.
 * Uses the road travel time store→buyer measured at checkout (Routes API) and scales
 * the courier's remaining straight-line distance by the same road/straight ratio.
 */
export function computeEta(o: OrderDoc, avgPrep: number, courierPos?: LatLng | null): Date | null {
  const now = new Date();
  const store = { lat: o.store.lat, lng: o.store.lng };
  const buyer = { lat: o.address.lat, lng: o.address.lng };
  const straight = roughMinutes(distanceKm(store, buyer));
  const ratio = o.travelMinutes > 0 ? o.travelMinutes / straight : 1;
  const travel = (from: LatLng, to: LatLng) => Math.max(1, Math.round(roughMinutes(distanceKm(from, to)) * ratio));
  const pos = courierPos ?? o.courierLocation;

  switch (o.status) {
    case 'PLACED':
      return addMin(now, avgPrep + o.travelMinutes + cfg.pickupBufferMin);
    case 'PREPARING':
    case 'READY': {
      const readyAt = o.status === 'READY' ? now : later(now, addMin(o.acceptedAt?.toDate() ?? now, o.prepMinutes ?? avgPrep));
      const pickup = o.courierId && pos ? later(readyAt, addMin(now, travel(pos, store))) : addMin(readyAt, cfg.pickupBufferMin);
      return addMin(pickup, o.travelMinutes + 1);
    }
    case 'PICKED_UP':
      return pos ? addMin(now, travel(pos, buyer) + 1) : o.estimatedDeliveryAt?.toDate() ?? null;
    default:
      return null;
  }
}
