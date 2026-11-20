import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { NotificationBell } from '@/components/NotificationBell';
import { SellerOrderActions } from '@/components/OrderActions';
import { OrderCard } from '@/components/OrderCard';
import { Screen } from '@/components/Screen';
import { Card, Chip, Empty, Loading, Row, Toggle } from '@/components/ui';
import { api } from '@/lib/api';
import { azn, hoursText } from '@/lib/format';
import type { Order, OrderStatus, SellerStore } from '@/lib/types';
import { colors, font, space } from '@/theme';

interface Stats {
  todayRevenue: number;
  todayOrders: number;
  weekRevenue: number;
  weekOrders: number;
  activeOrders: number;
  rating: number;
  ratingCount: number;
}

const COLUMNS: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: 'new', label: 'Yeni', statuses: ['PLACED'] },
  { key: 'prep', label: 'Hazırlanır', statuses: ['PREPARING'] },
  { key: 'ready', label: 'Hazır / yolda', statuses: ['READY', 'PICKED_UP'] },
];

export default function SellerOrders() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('new');
  const store = useQuery({ queryKey: ['seller', 'store'], queryFn: () => api.get<SellerStore>('/seller/store') });
  const stats = useQuery({ queryKey: ['seller', 'stats'], queryFn: () => api.get<Stats>('/seller/stats') });
  const orders = useQuery({ queryKey: ['seller', 'orders', 'active'], queryFn: () => api.get<Order[]>('/seller/orders?active=1'), refetchInterval: 20_000 });
  const history = useQuery({ queryKey: ['seller', 'orders', 'all'], queryFn: () => api.get<Order[]>('/seller/orders'), enabled: tab === 'done' });
  const toggleOpen = useMutation({
    mutationFn: (isOpen: boolean) => api.patch('/seller/store', { isOpen }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seller', 'store'] }),
  });

  if (store.isLoading) return <Loading />;
  if (store.error) return <Screen title="Sifarişlər"><Empty icon="alert-circle-outline" title="Məkan tapılmadı" text={(store.error as Error).message} /></Screen>;

  const list =
    tab === 'done'
      ? (history.data ?? []).filter((o) => ['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status))
      : (orders.data ?? []).filter((o) => COLUMNS.find((c) => c.key === tab)!.statuses.includes(o.status));
  const count = (k: string) => (orders.data ?? []).filter((o) => COLUMNS.find((c) => c.key === k)!.statuses.includes(o.status)).length;

  return (
    <Screen title={store.data?.name} right={<NotificationBell />} onRefresh={() => qc.invalidateQueries({ queryKey: ['seller'] })} refreshing={orders.isRefetching}>
      <Card style={{ marginBottom: space.lg, backgroundColor: store.data?.isOpen ? colors.successSoft : colors.dangerSoft, borderWidth: 0 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={font.h3}>{store.data?.isOpen ? 'Sifariş qəbul edilir' : 'Məkan bağlıdır'}</Text>
            <Text style={font.small}>
              İş saatları: {store.data ? hoursText(store.data.opensAt, store.data.closesAt) : ''}
            </Text>
          </View>
          <Toggle value={!!store.data?.isOpen} onChange={(v) => toggleOpen.mutate(v)} />
        </Row>
      </Card>

      <Row gap={space.md} style={{ marginBottom: space.lg }}>
        <Stat label="Bu gün" value={azn(stats.data?.todayRevenue ?? 0)} sub={`${stats.data?.todayOrders ?? 0} sifariş`} />
        <Stat label="7 gün" value={azn(stats.data?.weekRevenue ?? 0)} sub={`${stats.data?.weekOrders ?? 0} sifariş`} />
        <Stat label="Reytinq" value={stats.data?.ratingCount ? stats.data.rating.toFixed(1) : '—'} sub={`${stats.data?.ratingCount ?? 0} rəy`} />
      </Row>

      <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
        {COLUMNS.map((c) => (
          <Chip key={c.key} label={`${c.label}${count(c.key) ? ` (${count(c.key)})` : ''}`} active={tab === c.key} onPress={() => setTab(c.key)} />
        ))}
        <Chip label="Tarixçə" active={tab === 'done'} onPress={() => setTab('done')} />
      </Row>

      {!list.length ? (
        <Empty icon="receipt-outline" title={tab === 'new' ? 'Yeni sifariş yoxdur' : 'Burada sifariş yoxdur'} text={tab === 'new' ? 'Yeni sifariş gələndə bildiriş alacaqsınız.' : undefined} />
      ) : (
        list.map((o) => <OrderCard key={o.id} order={o} actions={tab !== 'done' ? <SellerOrderActions order={o} /> : undefined} />)
      )}
    </Screen>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card style={{ flex: 1, padding: space.md }}>
      <Text style={font.tiny}>{label}</Text>
      <Text style={[font.h3, { color: colors.primary, marginVertical: 2 }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={font.tiny}>{sub}</Text>
    </Card>
  );
}
