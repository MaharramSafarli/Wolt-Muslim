import { router } from 'expo-router';
import { Text } from 'react-native';
import { Card, Empty, NotificationBell, OrderCard, Row, Screen, azn, colors, font, space, toDate, useRows, type Order } from '@halalgo/shared';

export default function AdminDashboard() {
  const active = useRows<Order>({ table: 'orders', in: { status: ['PLACED', 'PREPARING', 'READY', 'PICKED_UP'] }, order: { column: 'placed_at', ascending: false } });
  const delivered = useRows<Order>({ table: 'orders', eq: { status: 'DELIVERED' }, order: { column: 'placed_at', ascending: false }, limit: 300 });
  const couriers = useRows({ table: 'couriers', select: 'id', eq: { is_online: true } });
  const apps = useRows({ table: 'partner_applications', select: 'id', eq: { status: 'NEW' } });
  const pending = useRows({ table: 'profiles', select: 'id', eq: { status: 'PENDING' } });
  const stores = useRows({ table: 'stores', select: 'id', eq: { is_active: true } });

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const today = delivered.data.filter((o) => (toDate(o.deliveredAt)?.getTime() ?? 0) >= startOfDay.getTime());
  const tiles: [string, string, (() => void)?][] = [
    ['Bu gün dövriyyə', azn(today.reduce((s, o) => s + o.total, 0))],
    ['Bu gün sifariş', String(today.length)],
    ['Aktiv sifariş', String(active.data.length)],
    ['Onlayn kuryer', String(couriers.data.length)],
    ['Yeni müraciət', String(apps.data.length), () => router.push('/admin/applications')],
    ['Təsdiq gözləyən', String(pending.data.length), () => router.push('/admin/users')],
    ['Aktiv məkanlar', String(stores.data.length), () => router.push('/admin/stores')],
  ];
  return (
    <Screen title="Admin panel" right={<NotificationBell />}>
      <Row gap={space.md} style={{ flexWrap: 'wrap', marginBottom: space.xl }}>
        {tiles.map(([label, value, onPress]) => (
          <Card key={label} onPress={onPress} style={{ flexGrow: 1, flexBasis: '45%', padding: space.md }}>
            <Text style={font.tiny}>{label}</Text>
            <Text style={[font.h2, { color: colors.primary, marginTop: 2 }]}>{value}</Text>
          </Card>
        ))}
      </Row>
      <Text style={[font.h2, { marginBottom: space.md }]}>Canlı sifarişlər</Text>
      {!active.data.length ? <Empty icon="pulse-outline" title="Aktiv sifariş yoxdur" /> : active.data.map((o) => <OrderCard key={o.id} order={o} showStore />)}
    </Screen>
  );
}
