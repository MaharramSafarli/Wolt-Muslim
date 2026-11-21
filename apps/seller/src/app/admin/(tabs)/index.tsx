import { router } from 'expo-router';
import { collection, limit, orderBy, query, where } from 'firebase/firestore';
import { Text } from 'react-native';
import { Card, Empty, NotificationBell, OrderCard, Row, Screen, azn, colors, db, font, space, toDate, useQueryDocs, type Order } from '@halalgo/shared';

export default function AdminDashboard() {
  const active = useQueryDocs<Order>(query(collection(db, 'orders'), where('status', 'in', ['PLACED', 'PREPARING', 'READY', 'PICKED_UP']), orderBy('placedAt', 'desc')), 'admin-active');
  const delivered = useQueryDocs<Order>(query(collection(db, 'orders'), where('status', '==', 'DELIVERED'), orderBy('placedAt', 'desc'), limit(300)), 'admin-delivered');
  const couriers = useQueryDocs(query(collection(db, 'couriers'), where('isOnline', '==', true)), 'admin-online');
  const apps = useQueryDocs(query(collection(db, 'partnerApplications'), where('status', '==', 'NEW')), 'apps-new');
  const pending = useQueryDocs(query(collection(db, 'users'), where('status', '==', 'PENDING')), 'users-pending');
  const stores = useQueryDocs(query(collection(db, 'stores'), where('isActive', '==', true)), 'admin-stores-active');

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
