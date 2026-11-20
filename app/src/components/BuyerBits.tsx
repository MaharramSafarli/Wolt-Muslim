import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { DEFAULT_LOCATION } from '@/config';
import { api } from '@/lib/api';
import { azn, isActiveStatus, minutesUntil, statusLabel } from '@/lib/format';
import type { Address, Order } from '@/lib/types';
import { cartCount, cartSubtotal, useCart } from '@/store/cart';
import { useDelivery } from '@/store/delivery';
import { colors, font, radius, shadow, space } from '@/theme';

/** Current delivery coordinates (selected address, else first saved address, else Baku center). */
export function useBuyerLocation() {
  const { location, setLocation } = useDelivery();
  const { data: addresses } = useQuery({ queryKey: ['addresses'], queryFn: () => api.get<Address[]>('/addresses') });
  useEffect(() => {
    if (!location && addresses?.length) {
      const a = addresses[0];
      setLocation({ addressId: a.id, label: a.label, street: a.street, details: a.details, lat: a.lat, lng: a.lng });
    }
  }, [location, addresses, setLocation]);
  return { location, coords: location ?? DEFAULT_LOCATION };
}

export function AddressBar() {
  const { location } = useBuyerLocation();
  return (
    <Pressable onPress={() => router.push('/buyer/addresses')} style={{ flex: 1 }}>
      <Text style={font.tiny}>Çatdırılma ünvanı</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text style={[font.h3, { color: colors.primary, flexShrink: 1 }]} numberOfLines={1}>
          {location ? location.street : 'Ünvan seçin'}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.primary} />
      </View>
    </Pressable>
  );
}

/** Blue floating bar for an order in progress, like the one on top of the tab bar. */
export function ActiveOrderBar() {
  const { data } = useQuery({ queryKey: ['orders', 'mine'], queryFn: () => api.get<Order[]>('/orders/mine') });
  const active = data?.find((o) => isActiveStatus(o.status));
  if (!active) return null;
  const mins = minutesUntil(active.estimatedDeliveryAt);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/order/[id]', params: { id: active.id } })}
      style={[{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, backgroundColor: colors.primary, borderRadius: radius.lg, padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md }, shadow]}
    >
      <Text style={{ fontSize: 26 }}>🛵</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>{active.store.name}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>{statusLabel[active.status]}</Text>
      </View>
      {mins ? (
        <View style={{ alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 20 }}>{mins}</Text>
          <Text style={{ color: '#fff', fontSize: 11 }}>dəq</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function CartBar({ storeId }: { storeId?: string }) {
  const { items, storeId: cartStore } = useCart();
  const count = cartCount(items);
  if (!count || (storeId && storeId !== cartStore)) return null;
  return (
    <Pressable
      onPress={() => router.push('/buyer/cart')}
      style={[{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, backgroundColor: colors.primary, borderRadius: radius.md, height: 56, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center' }, shadow]}
    >
      <View style={{ backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 3 }}>
        <Text style={{ color: '#fff', fontWeight: '800' }}>{count}</Text>
      </View>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16, flex: 1, textAlign: 'center' }}>Səbətə bax</Text>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{azn(cartSubtotal(items))}</Text>
    </Pressable>
  );
}
