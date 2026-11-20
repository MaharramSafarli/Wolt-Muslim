import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { StoreImage } from '@/components/StoreImage';
import { Badge, Button, Card, Empty, Loading, Row } from '@/components/ui';
import { api } from '@/lib/api';
import { azn, dateTime, statusLabel, statusTone } from '@/lib/format';
import type { Order } from '@/lib/types';
import { font, radius, space } from '@/theme';

export default function Orders() {
  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ['orders', 'mine'], queryFn: () => api.get<Order[]>('/orders/mine') });
  return (
    <Screen back title="Sifarişlərim" onRefresh={refetch} refreshing={isRefetching}>
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
        <Empty icon="receipt-outline" title="Hələ sifariş yoxdur" action={<Button title="Sifariş et" size="md" onPress={() => router.replace('/buyer')} />} />
      ) : (
        data.map((o) => (
          <Card key={o.id} style={{ marginBottom: space.md }} onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}>
            <Row gap={space.md}>
              <StoreImage uri={o.store.logoUrl} seed={o.store.name} style={{ width: 52, height: 52, borderRadius: radius.md }} emojiSize={24} />
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{o.store.name}</Text>
                <Text style={font.small}>
                  {dateTime(o.placedAt)} · {azn(o.total)}
                </Text>
              </View>
              <Badge label={statusLabel[o.status]} tone={statusTone[o.status]} />
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}
