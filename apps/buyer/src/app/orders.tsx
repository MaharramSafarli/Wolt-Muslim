import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Badge, Button, Card, Empty, Loading, Row, Screen, StoreImage, azn, dateTime, font, radius, space, statusLabel, statusTone } from '@halalgo/shared';
import { useMyOrders } from '@/components/data';

export default function Orders() {
  const { data, loading } = useMyOrders();
  return (
    <Screen back title="Sifarişlərim">
      {loading ? (
        <Loading />
      ) : !data.length ? (
        <Empty icon="receipt-outline" title="Hələ sifariş yoxdur" action={<Button title="Sifariş et" size="md" onPress={() => router.replace('/')} />} />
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
