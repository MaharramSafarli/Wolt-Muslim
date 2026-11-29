import { useAuth, useRows, type Order, type Store } from '@halalgo/shared';

/** The seller's store (one store per seller account). */
export function useMyStore() {
  const uid = useAuth((s) => s.user?.id);
  const { data, loading } = useRows<Store>(uid ? { table: 'stores', eq: { owner_id: uid }, order: { column: 'created_at' }, limit: 1 } : null);
  return { store: data[0] ?? null, loading };
}

export function useSellerOrders(active: boolean) {
  const uid = useAuth((s) => s.user?.id);
  return useRows<Order>(
    !uid
      ? null
      : active
        ? { table: 'orders', eq: { seller_id: uid }, in: { status: ['PLACED', 'PREPARING', 'READY', 'PICKED_UP'] }, order: { column: 'placed_at' } }
        : { table: 'orders', eq: { seller_id: uid }, order: { column: 'placed_at', ascending: false }, limit: 200 },
  );
}
