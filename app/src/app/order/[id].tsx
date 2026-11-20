import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { AppMap, type MapMarker } from '@/components/map';
import { CancelOrderButton, CourierOrderActions, RateOrder, SellerOrderActions } from '@/components/OrderActions';
import { OrderItems } from '@/components/OrderItems';
import { OrderTimeline } from '@/components/OrderTimeline';
import { Screen } from '@/components/Screen';
import { Badge, Button, Card, Empty, IconButton, Loading, Row } from '@/components/ui';
import { api } from '@/lib/api';
import { isActiveStatus, minutesUntil, statusLabel, statusTone, time, vehicleEmoji, vehicleLabel } from '@/lib/format';
import { useOrderRoom } from '@/lib/socket';
import type { Order } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { colors, font, radius, space } from '@/theme';

const HEADLINE: Record<Order['status'], string> = {
  PLACED: 'Məkan sifarişinizi təsdiqləyir',
  PREPARING: 'Sifarişiniz hazırlanır',
  READY: 'Sifariş hazırdır, kuryer gəlir',
  PICKED_UP: 'Kuryer yoldadır',
  DELIVERED: 'Sifariş çatdırıldı. Nuş olsun!',
  CANCELLED: 'Sifariş ləğv edildi',
  REJECTED: 'Məkan sifarişi rədd etdi',
};

/** Live order tracking: ETA, courier on the map, status timeline. Shared by every role. */
export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const role = useAuth((s) => s.user?.role);
  const { data: order, isLoading, error, refetch } = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.get<Order>(`/orders/${id}`),
    refetchInterval: 30_000, // safety net in addition to live socket updates
  });
  useOrderRoom(id);

  // re-render every 30s so "x min" stays fresh
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  if (isLoading) return <Loading />;
  if (!order)
    return (
      <Screen back scroll={false}>
        <Empty icon="alert-circle-outline" title="Sifariş tapılmadı" text={(error as Error)?.message} />
      </Screen>
    );

  const active = isActiveStatus(order.status);
  const mins = minutesUntil(order.estimatedDeliveryAt);
  const pos = order.courier?.courier;
  const markers: MapMarker[] = [
    { id: 'store', lat: order.store.lat, lng: order.store.lng, kind: 'store', label: order.store.name },
    { id: 'home', lat: order.lat, lng: order.lng, kind: 'home', label: 'Çatdırılma ünvanı' },
  ];
  if (active && pos?.lat != null && pos?.lng != null) markers.push({ id: 'courier', lat: pos.lat, lng: pos.lng, kind: 'courier', label: order.courier!.name });
  const route = order.status === 'PICKED_UP' && markers.length === 3 ? ['courier', 'home'] : markers.length === 3 ? ['courier', 'store', 'home'] : ['store', 'home'];

  return (
    <Screen back title={`Sifariş #${order.code}`} onRefresh={refetch} contentStyle={{ padding: 0 }}>
      {active || order.status === 'DELIVERED' ? <AppMap markers={markers} route={route} height={300} /> : null}

      <View style={{ padding: space.lg, marginTop: active ? -24 : 0, backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl }}>
        {/* ETA header */}
        {active && order.estimatedDeliveryAt ? (
          <View style={{ alignItems: 'center', marginBottom: space.lg }}>
            <Text style={font.small}>Təxmini çatdırılma</Text>
            <Text style={{ fontSize: 44, fontWeight: '900', color: colors.text, letterSpacing: -1 }}>{time(order.estimatedDeliveryAt)}</Text>
            <View style={{ backgroundColor: colors.primarySoft, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill }}>
              <Text style={{ color: colors.primary, fontWeight: '800' }}>~{mins} dəqiqə</Text>
            </View>
          </View>
        ) : null}
        <Text style={[font.h2, { textAlign: active ? 'center' : 'left' }]}>{HEADLINE[order.status]}</Text>
        {order.cancelReason && !active ? <Text style={[font.small, { marginTop: 4 }]}>{order.cancelReason}</Text> : null}
        <View style={{ alignItems: active ? 'center' : 'flex-start', marginTop: space.sm, marginBottom: space.lg }}>
          <Badge label={statusLabel[order.status]} tone={statusTone[order.status]} />
        </View>

        {/* Role-specific actions */}
        {role === 'SELLER' && active && (
          <Card style={{ marginBottom: space.lg }}>
            <SellerOrderActions order={order} />
          </Card>
        )}
        {role === 'COURIER' && active && order.courierId && (
          <Card style={{ marginBottom: space.lg }}>
            <CourierOrderActions order={order} />
          </Card>
        )}
        {role === 'BUYER' && order.status === 'DELIVERED' && (
          <Card style={{ marginBottom: space.lg }}>
            <RateOrder order={order} />
          </Card>
        )}

        {/* Courier */}
        {order.courier && active && (
          <Card style={{ marginBottom: space.lg }}>
            <Row gap={space.md}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 24 }}>{vehicleEmoji[order.courier.courier?.vehicle ?? 'SCOOTER']}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{order.courier.name}</Text>
                <Text style={font.small}>Kuryer · {vehicleLabel[order.courier.courier?.vehicle ?? 'SCOOTER']}</Text>
              </View>
              {role !== 'COURIER' && <IconButton icon="call" bg={colors.primarySoft} color={colors.primary} onPress={() => Linking.openURL(`tel:${order.courier!.phone}`)} />}
            </Row>
          </Card>
        )}
        {active && !order.courier && order.status !== 'PLACED' && (
          <Card style={{ marginBottom: space.lg, backgroundColor: colors.bgSoft, borderWidth: 0 }}>
            <Text style={font.body}>🔎 Ən yaxın kuryer axtarılır…</Text>
          </Card>
        )}

        <Card style={{ marginBottom: space.lg }}>
          <OrderTimeline order={order} />
        </Card>

        <Card style={{ marginBottom: space.lg }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
            <Text style={font.h3}>{order.store.name}</Text>
            {role !== 'SELLER' && order.store.phone ? <IconButton icon="call-outline" size={34} onPress={() => Linking.openURL(`tel:${order.store.phone}`)} /> : null}
          </Row>
          <OrderItems order={order} />
        </Card>

        <Card style={{ marginBottom: space.lg }}>
          <Text style={[font.h3, { marginBottom: 6 }]}>Çatdırılma ünvanı</Text>
          <Text style={font.body}>{order.addressText}</Text>
          {order.addressDetails ? <Text style={font.small}>{order.addressDetails}</Text> : null}
          {role !== 'BUYER' && (
            <Text style={[font.small, { marginTop: 6 }]}>
              👤 {order.buyer.name} · {order.buyer.phone}
            </Text>
          )}
          {order.note ? <Text style={[font.small, { marginTop: 6 }]}>💬 {order.note}</Text> : null}
        </Card>

        {role === 'BUYER' && order.status === 'PLACED' && <CancelOrderButton order={order} />}
        {role === 'ADMIN' && active && <CancelOrderButton order={order} admin />}
        {role === 'BUYER' && !active && order.store.phone && (
          <Button title="Kömək lazımdır?" variant="ghost" onPress={() => Linking.openURL(`tel:${order.store.phone}`)} />
        )}
      </View>
    </Screen>
  );
}
