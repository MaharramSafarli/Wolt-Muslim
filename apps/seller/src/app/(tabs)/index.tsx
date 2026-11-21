import { doc, updateDoc } from 'firebase/firestore';
import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  Card, Chip, Empty, Loading, NotificationBell, OrderCard, Row, Screen, SellerOrderActions, Toggle, azn, colors, db, font, hoursText, space, toDate,
  type OrderStatus,
} from '@halalgo/shared';
import { useMyStore, useSellerOrders } from '@/lib/store';

const COLUMNS: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: 'new', label: 'Yeni', statuses: ['PLACED'] },
  { key: 'prep', label: 'Hazırlanır', statuses: ['PREPARING'] },
  { key: 'ready', label: 'Hazır / yolda', statuses: ['READY', 'PICKED_UP'] },
];

export default function SellerOrders() {
  const [tab, setTab] = useState('new');
  const { store, loading } = useMyStore();
  const active = useSellerOrders(true);
  const history = useSellerOrders(false);

  if (loading) return <Loading />;
  if (!store)
    return (
      <Screen title="Sifarişlər">
        <Empty icon="alert-circle-outline" title="Məkan tapılmadı" text="Hesabınıza bağlı məkan yoxdur. Dəstək ilə əlaqə saxlayın." />
      </Screen>
    );

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const delivered = history.data.filter((o) => o.status === 'DELIVERED');
  const sum = (from: number) => {
    const l = delivered.filter((o) => (toDate(o.deliveredAt)?.getTime() ?? 0) >= from);
    return { revenue: l.reduce((s, o) => s + o.subtotal, 0), count: l.length };
  };
  const today = sum(startOfDay.getTime());
  const week = sum(Date.now() - 7 * 86400_000);
  const inCol = (k: string) => active.data.filter((o) => COLUMNS.find((c) => c.key === k)!.statuses.includes(o.status));
  const list = tab === 'done' ? history.data.filter((o) => ['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status)) : inCol(tab);

  return (
    <Screen title={store.name} right={<NotificationBell />}>
      <Card style={{ marginBottom: space.lg, backgroundColor: store.isOpen ? colors.successSoft : colors.dangerSoft, borderWidth: 0 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={font.h3}>{store.isOpen ? 'Sifariş qəbul edilir' : 'Məkan bağlıdır'}</Text>
            <Text style={font.small}>İş saatları: {hoursText(store.opensAt, store.closesAt)}</Text>
          </View>
          <Toggle value={store.isOpen} onChange={(v) => updateDoc(doc(db, 'stores', store.id), { isOpen: v })} />
        </Row>
      </Card>

      <Row gap={space.md} style={{ marginBottom: space.lg }}>
        <Stat label="Bu gün" value={azn(today.revenue)} sub={`${today.count} sifariş`} />
        <Stat label="7 gün" value={azn(week.revenue)} sub={`${week.count} sifariş`} />
        <Stat label="Reytinq" value={store.ratingCount ? store.rating.toFixed(1) : '—'} sub={`${store.ratingCount} rəy`} />
      </Row>

      <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
        {COLUMNS.map((c) => {
          const n = inCol(c.key).length;
          return <Chip key={c.key} label={`${c.label}${n ? ` (${n})` : ''}`} active={tab === c.key} onPress={() => setTab(c.key)} />;
        })}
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
