import { useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';
import { OrderCard } from '@/components/OrderCard';
import { Screen } from '@/components/Screen';
import { Card, Empty, Loading, Row } from '@/components/ui';
import { api } from '@/lib/api';
import { azn } from '@/lib/format';
import type { Order } from '@/lib/types';
import { colors, font, space } from '@/theme';

interface History {
  orders: Order[];
  today: { earnings: number; count: number };
  week: { earnings: number; count: number };
}

export default function CourierHistory() {
  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ['courier', 'history'], queryFn: () => api.get<History>('/courier/history') });
  if (isLoading) return <Loading />;
  return (
    <Screen title="Qazanc" onRefresh={refetch} refreshing={isRefetching}>
      <Row gap={space.md} style={{ marginBottom: space.xl }}>
        <Stat label="Bu gün" value={azn(data?.today.earnings ?? 0)} sub={`${data?.today.count ?? 0} çatdırılma`} />
        <Stat label="Son 7 gün" value={azn(data?.week.earnings ?? 0)} sub={`${data?.week.count ?? 0} çatdırılma`} />
      </Row>
      <Text style={[font.h2, { marginBottom: space.md }]}>Tarixçə</Text>
      {!data?.orders.length ? <Empty icon="time-outline" title="Hələ çatdırılma yoxdur" /> : data.orders.map((o) => <OrderCard key={o.id} order={o} showStore />)}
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
