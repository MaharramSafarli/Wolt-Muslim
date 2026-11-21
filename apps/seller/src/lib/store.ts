import { collection, limit, orderBy, query, where } from 'firebase/firestore';
import { db, useAuth, useQueryDocs, type Order, type Store } from '@halalgo/shared';

/** The seller's store (one store per seller account). */
export function useMyStore() {
  const uid = useAuth((s) => s.user?.id);
  const { data, loading } = useQueryDocs<Store>(uid ? query(collection(db, 'stores'), where('ownerId', '==', uid), limit(1)) : null, `my-store-${uid}`);
  return { store: data[0] ?? null, loading };
}

export function useSellerOrders(active: boolean) {
  const uid = useAuth((s) => s.user?.id);
  const q = !uid
    ? null
    : active
      ? query(collection(db, 'orders'), where('sellerId', '==', uid), where('status', 'in', ['PLACED', 'PREPARING', 'READY', 'PICKED_UP']), orderBy('placedAt', 'asc'))
      : query(collection(db, 'orders'), where('sellerId', '==', uid), orderBy('placedAt', 'desc'), limit(200));
  return useQueryDocs<Order>(q, `seller-orders-${uid}-${active}`);
}
