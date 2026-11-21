import { collection, orderBy, query, where, limit } from 'firebase/firestore';
import { useEffect, useMemo } from 'react';
import { DEFAULT_LOCATION, db, storeCard, useAuth, useQueryDocs, type Address, type Order, type Store } from '@halalgo/shared';
import { useDelivery } from '@/store/delivery';

/** Current delivery coordinates: chosen address → first saved address → Baku centre. */
export function useBuyerLocation() {
  const { location, setLocation } = useDelivery();
  const uid = useAuth((s) => s.user?.id);
  const { data: addresses } = useQueryDocs<Address>(uid ? query(collection(db, `users/${uid}/addresses`)) : null, `addr-${uid}`);
  useEffect(() => {
    if (!location && addresses.length) {
      const a = addresses[0];
      setLocation({ addressId: a.id, label: a.label, street: a.street, details: a.details, lat: a.lat, lng: a.lng });
    }
  }, [location, addresses, setLocation]);
  return { location, coords: location ?? DEFAULT_LOCATION };
}

/** All active stores with distance, fee and ETA for the current address, open ones first. */
export function useStores() {
  const { coords } = useBuyerLocation();
  const { data, loading } = useQueryDocs<Store>(query(collection(db, 'stores'), where('isActive', '==', true)), 'stores');
  const stores = useMemo(
    () => data.map((s) => storeCard(s, coords)).sort((a, b) => Number(b.openNow) - Number(a.openNow) || a.distanceKm - b.distanceKm),
    [data, coords],
  );
  return { stores, loading };
}

export function useMyOrders(max = 50) {
  const uid = useAuth((s) => s.user?.id);
  return useQueryDocs<Order>(uid ? query(collection(db, 'orders'), where('buyerId', '==', uid), orderBy('placedAt', 'desc'), limit(max)) : null, `my-orders-${uid}-${max}`);
}
