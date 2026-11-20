import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { azn, dateTime, minutesUntil, statusLabel, statusTone, time } from '@/lib/format';
import type { Order } from '@/lib/types';
import { colors, font, space } from '@/theme';
import { Badge, Card, Row } from './ui';

/** Compact order card used in seller, courier and admin lists. */
export function OrderCard({ order, actions, showStore, showBuyer = true }: { order: Order; actions?: ReactNode; showStore?: boolean; showBuyer?: boolean }) {
  const mins = minutesUntil(order.estimatedDeliveryAt);
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);
  return (
    <Card style={{ marginBottom: space.md }} onPress={() => router.push({ pathname: '/order/[id]', params: { id: order.id } })}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={font.h3}>#{order.code}</Text>
        <Badge label={statusLabel[order.status]} tone={statusTone[order.status]} />
      </Row>
      <Text style={[font.small, { marginTop: 4 }]}>
        {dateTime(order.placedAt)} · {itemCount} məhsul · {azn(order.total)}
      </Text>
      {showStore && <Text style={[font.body, { marginTop: 6, fontWeight: '600' }]}>🏪 {order.store.name}</Text>}
      {showBuyer && (
        <Text style={[font.body, { marginTop: 6 }]} numberOfLines={1}>
          📍 {order.addressText}
        </Text>
      )}
      <View style={{ marginTop: space.sm }}>
        {order.items.slice(0, 4).map((i) => (
          <Text key={i.id} style={font.small}>
            {i.quantity}× {i.name}
            {i.note ? ` — “${i.note}”` : ''}
          </Text>
        ))}
        {order.items.length > 4 && <Text style={font.small}>+{order.items.length - 4} məhsul</Text>}
      </View>
      {order.note ? <Text style={[font.small, { marginTop: 6, color: colors.text }]}>💬 {order.note}</Text> : null}
      <Row gap={12} style={{ marginTop: space.sm }}>
        {order.courier && <Text style={font.small}>🛵 {order.courier.name}</Text>}
        {mins && ['PLACED', 'PREPARING', 'READY', 'PICKED_UP'].includes(order.status) && order.estimatedDeliveryAt && (
          <Text style={[font.small, { color: colors.primary, fontWeight: '700' }]}>
            Çatdırılma ~{time(order.estimatedDeliveryAt)} ({mins} dəq)
          </Text>
        )}
      </Row>
      {actions ? <View style={{ marginTop: space.md, gap: space.sm }}>{actions}</View> : null}
    </Card>
  );
}
