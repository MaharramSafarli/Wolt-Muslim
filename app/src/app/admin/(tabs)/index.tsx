import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Text } from 'react-native';
import { NotificationBell } from '@/components/NotificationBell';
import { OrderCard } from '@/components/OrderCard';
import { Screen } from '@/components/Screen';
import { Card, Empty, Row } from '@/components/ui';
import { api } from '@/lib/api';
import { azn } from '@/lib/format';
import type { Order } from '@/lib/types';
import { colors, font, space } from '@/theme';

interface Stats {
  todayRevenue: number;
  todayOrders: number;
  activeOrders: number;
  newApplications: number;
  pendingCouriers: number;
  onlineCouriers: number;
  stores: number;
  buyers: number;
}

export default function AdminDashboard() {
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api.get<Stats>('/admin/stats'), refetchInterval: 30_000 });
  const orders = useQuery({ queryKey: ['admin', 'orders', 'active'], queryFn: () => api.get<Order[]>('/admin/orders?active=1'), refetchInterval: 20_000 });
  const s = stats.data;
  const tiles: [string, string, (() => void)?][] = [
    ['Bu gün dövriyyə', azn(s?.todayRevenue ?? 0)],
    ['Bu gün sifariş', String(s?.todayOrders ?? 0)],
    ['Aktiv sifariş', String(s?.activeOrders ?? 0)],
    ['Onlayn kuryer', String(s?.onlineCouriers ?? 0)],
    ['Yeni müraciət', String(s?.newApplications ?? 0), () => router.push('/admin/applications')],
    ['Təsdiq gözləyən kuryer', String(s?.pendingCouriers ?? 0), () => router.push('/admin/users')],
    ['Məkanlar', String(s?.stores ?? 0), () => router.push('/admin/stores')],
    ['Müştərilər', String(s?.buyers ?? 0)],
  ];
  return (
    <Screen title="Admin panel" right={<NotificationBell />} onRefresh={() => (stats.refetch(), orders.refetch())} refreshing={stats.isRefetching}>
      <Row gap={space.md} style={{ flexWrap: 'wrap', marginBottom: space.xl }}>
        {tiles.map(([label, value, onPress]) => (
          <Card key={label} onPress={onPress} style={{ flexGrow: 1, flexBasis: '45%', padding: space.md }}>
            <Text style={font.tiny}>{label}</Text>
            <Text style={[font.h2, { color: colors.primary, marginTop: 2 }]}>{value}</Text>
          </Card>
        ))}
      </Row>
      <Text style={[font.h2, { marginBottom: space.md }]}>Canlı sifarişlər</Text>
      {!orders.data?.length ? <Empty icon="pulse-outline" title="Aktiv sifariş yoxdur" /> : orders.data.map((o) => <OrderCard key={o.id} order={o} showStore />)}
    </Screen>
  );
}
