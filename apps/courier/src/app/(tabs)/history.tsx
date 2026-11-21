import { collection, limit, orderBy, query, where } from 'firebase/firestore';
import { Text, View } from 'react-native';
import { Card, Empty, Loading, OrderCard, Row, Screen, azn, colors, db, font, space, toDate, useAuth, useQueryDocs, type Order } from '@halalgo/shared';

export default function CourierHistory() {
  const uid = useAuth((s) => s.user?.id);
  const { data, loading } = useQueryDocs<Order>(
    uid ? query(collection(db, 'orders'), where('courierId', '==', uid), where('status', '==', 'DELIVERED'), orderBy('deliveredAt', 'desc'), limit(200)) : null,
    `history-${uid}`,
  );
  if (loading) return <Loading />;
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const weekAgo = Date.now() - 7 * 86400_000;
  const sum = (from: number) => {
    const list = data.filter((o) => (toDate(o.deliveredAt)?.getTime() ?? 0) >= from);
    return { earnings: list.reduce((s, o) => s + o.courierEarning, 0), count: list.length };
  };
  const today = sum(startOfDay.getTime());
  const week = sum(weekAgo);
  return (
    <Screen title="Qazanc">
      <Row gap={space.md} style={{ marginBottom: space.xl }}>
        <Stat label="Bu gün" value={azn(today.earnings)} sub={`${today.count} çatdırılma`} />
        <Stat label="Son 7 gün" value={azn(week.earnings)} sub={`${week.count} çatdırılma`} />
      </Row>
      <Text style={[font.h2, { marginBottom: space.md }]}>Tarixçə</Text>
      {!data.length ? <Empty icon="time-outline" title="Hələ çatdırılma yoxdur" /> : data.slice(0, 50).map((o) => <OrderCard key={o.id} order={o} showStore />)}
    </Screen>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card style={{ flex: 1, backgroundColor: colors.primarySoft, borderWidth: 0 }}>
      <Text style={font.small}>{label}</Text>
      <Text style={[font.h2, { color: colors.primary, marginVertical: 4 }]}>{value}</Text>
      <View>
        <Text style={font.tiny}>{sub}</Text>
      </View>
    </Card>
  );
}
