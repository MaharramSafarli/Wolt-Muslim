import { useEffect, useMemo } from 'react';
import { DEFAULT_LOCATION, storeCard, useAuth, useRows, useTariff, type Address, type Order, type Store } from '@halalgo/shared';
import { useDelivery } from '@/store/delivery';

/** Current delivery coordinates: chosen address → first saved address → Baku centre. */
export function useBuyerLocation() {
  const { location, setLocation } = useDelivery();
  const uid = useAuth((s) => s.user?.id);
  const { data: addresses } = useRows<Address>(uid ? { table: 'addresses', eq: { user_id: uid }, order: { column: 'created_at' } } : null);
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
  const tariff = useTariff();
  const { data, loading } = useRows<Store>({ table: 'stores', eq: { is_active: true } });
  const stores = useMemo(
    () => data.map((s) => storeCard(s, coords, tariff)).sort((a, b) => Number(b.openNow) - Number(a.openNow) || a.distanceKm - b.distanceKm),
    [data, coords, tariff],
  );
  return { stores, loading };
}

export function useMyOrders(max = 50) {
  const uid = useAuth((s) => s.user?.id);
  return useRows<Order>(uid ? { table: 'orders', eq: { buyer_id: uid }, order: { column: 'placed_at', ascending: false }, limit: max } : null);
}
