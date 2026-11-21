import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { REGION, cfg } from './lib/config';
import { Timestamp, db } from './lib/db';
import { computeEta } from './lib/eta';
import { distanceKm, roughMinutes } from './lib/geo';
import { notify } from './lib/notify';
import type { CourierDoc, OrderDoc } from './lib/types';

/**
 * The courier app writes its GPS position to couriers/{uid} every few seconds.
 * This copies it onto the courier's active orders (which the buyer is watching live),
 * updates the ETA and sends "courier is close" when within ~300 m.
 */
export const onCourierLocation = onDocumentWritten({ document: 'couriers/{uid}', region: REGION }, async (event) => {
  const after = event.data?.after.data() as CourierDoc | undefined;
  const before = event.data?.before.data() as CourierDoc | undefined;
  if (!after || after.lat == null || after.lng == null) return;
  if (before && before.lat === after.lat && before.lng === after.lng) return;

  const uid = event.params.uid;
  const active = await db.collection('orders').where('courierId', '==', uid).where('status', 'in', ['PREPARING', 'READY', 'PICKED_UP']).get();
  const pos = { lat: after.lat, lng: after.lng };

  for (const doc of active.docs) {
    const o = doc.data() as OrderDoc;
    const eta = computeEta(o, 15, pos);
    const patch: Partial<OrderDoc> = {
      courierLocation: { ...pos, heading: after.heading ?? null, at: Timestamp.now() },
      estimatedDeliveryAt: eta ? Timestamp.fromDate(eta) : o.estimatedDeliveryAt,
    };
    let arriving = false;
    if (o.status === 'PICKED_UP' && !o.arrivingNotified) {
      const km = distanceKm(pos, o.address);
      if (km <= cfg.arrivingDistanceKm) {
        patch.arrivingNotified = true;
        arriving = true;
      }
    }
    await doc.ref.update(patch);
    if (arriving) {
      const km = distanceKm(pos, o.address);
      await notify(o.buyerId, 'Kuryer yaxınlaşır', `Kuryer təxminən ${roughMinutes(km)} dəqiqəyə çatacaq.`, doc.id);
    }
  }
});
