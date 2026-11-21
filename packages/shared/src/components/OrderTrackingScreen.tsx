import { useLocalSearchParams } from 'expo-router';
import { Linking, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { isActiveStatus, minutesUntil, statusLabel, statusTone, time, vehicleEmoji, vehicleLabel } from '../format';
import { useDoc, useTicker } from '../hooks';
import { colors, font, radius, space } from '../theme';
import type { Order } from '../types';
import { AppMap, type MapMarker } from './AppMap';
import { CancelOrderButton, CourierOrderActions, RateOrder, SellerOrderActions } from './OrderActions';
import { OrderItems } from './OrderItems';
import { OrderTimeline } from './OrderTimeline';
import { Screen } from './Screen';
import { Badge, Button, Card, Empty, IconButton, Loading, Row } from './ui';

const HEADLINE: Record<Order['status'], string> = {
  PLACED: 'Məkan sifarişinizi təsdiqləyir',
  PREPARING: 'Sifarişiniz hazırlanır',
  READY: 'Sifariş hazırdır, kuryer gəlir',
  PICKED_UP: 'Kuryer yoldadır',
  DELIVERED: 'Sifariş çatdırıldı. Nuş olsun!',
  CANCELLED: 'Sifariş ləğv edildi',
  REJECTED: 'Məkan sifarişi rədd etdi',
};

/** Live order screen: ETA, courier on the Google map, timeline, and the actions for whoever is looking. */
export function OrderTrackingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const role = useAuth((s) => s.user?.role);
  const { data: order, loading } = useDoc<Order>(id ? `orders/${id}` : null);
  useTicker();

  if (loading) return <Loading />;
  if (!order)
    return (
      <Screen back scroll={false}>
        <Empty icon="alert-circle-outline" title="Sifariş tapılmadı" />
      </Screen>
    );

  const active = isActiveStatus(order.status);
  const mins = minutesUntil(order.estimatedDeliveryAt);
  const pos = order.courierLocation;
  const markers: MapMarker[] = [
    { id: 'store', lat: order.store.lat, lng: order.store.lng, kind: 'store', label: order.store.name },
    { id: 'home', lat: order.address.lat, lng: order.address.lng, kind: 'home', label: 'Çatdırılma ünvanı' },
  ];
  if (active && pos) markers.push({ id: 'courier', lat: pos.lat, lng: pos.lng, kind: 'courier', label: order.courier?.name });
  const courierLeg = pos && active ? (order.status === 'PICKED_UP' ? ['courier', 'home'] : ['courier', 'store']) : undefined;

  return (
    <Screen back title={`Sifariş #${order.code}`} contentStyle={{ padding: 0 }}>
      {(active || order.status === 'DELIVERED') && <AppMap markers={markers} polyline={order.route} route={courierLeg} height={300} />}

      <View style={{ padding: space.lg, marginTop: active ? -24 : 0, backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl }}>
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

        {order.courier && active && (
          <Card style={{ marginBottom: space.lg }}>
            <Row gap={space.md}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 24 }}>{vehicleEmoji[order.courier.vehicle]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{order.courier.name}</Text>
                <Text style={font.small}>Kuryer · {vehicleLabel[order.courier.vehicle]}</Text>
              </View>
              {role !== 'COURIER' && <IconButton icon="call" bg={colors.primarySoft} color={colors.primary} onPress={() => Linking.openURL(`tel:${order.courier!.phone}`)} />}
            </Row>
          </Card>
        )}
        {active && !order.courier && order.status !== 'PLACED' && (
          <Card style={{ marginBottom: space.lg, backgroundColor: colors.bgSoft, borderWidth: 0 }}>
            <Text style={font.body}>🔎 Kuryer axtarılır…</Text>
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
          <Text style={font.body}>{order.address.street}</Text>
          {order.address.details ? <Text style={font.small}>{order.address.details}</Text> : null}
          {role !== 'BUYER' && (
            <Text style={[font.small, { marginTop: 6 }]}>
              👤 {order.buyer.name} · {order.buyer.phone}
            </Text>
          )}
          {order.note ? <Text style={[font.small, { marginTop: 6 }]}>💬 {order.note}</Text> : null}
        </Card>

        {((role === 'BUYER' && order.status === 'PLACED') || (role === 'ADMIN' && active)) && <CancelOrderButton order={order} />}
        {role === 'BUYER' && !active && order.store.phone && <Button title="Kömək lazımdır?" variant="ghost" onPress={() => Linking.openURL(`tel:${order.store.phone}`)} />}
      </View>
    </Screen>
  );
}
