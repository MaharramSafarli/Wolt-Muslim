import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useBuyerLocation } from '@/components/BuyerBits';
import { Screen } from '@/components/Screen';
import { StoreImage } from '@/components/StoreImage';
import { Button, Empty, Row, Stepper, SummaryLine } from '@/components/ui';
import { api } from '@/lib/api';
import { azn } from '@/lib/format';
import type { StoreDetail } from '@/lib/types';
import { cartSubtotal, useCart } from '@/store/cart';
import { colors, font, radius, space } from '@/theme';

export default function Cart() {
  const { items, storeId, storeName, setQuantity, clear } = useCart();
  const { coords } = useBuyerLocation();
  const { data: store } = useQuery({
    queryKey: ['store', storeId, coords.lat, coords.lng],
    queryFn: () => api.get<StoreDetail>(`/stores/${storeId}?lat=${coords.lat}&lng=${coords.lng}`),
    enabled: !!storeId,
  });
  const subtotal = cartSubtotal(items);
  const belowMin = store ? subtotal < store.minOrder : false;

  if (!items.length)
    return (
      <Screen back title="Səbət" scroll={false}>
        <Empty icon="bag-outline" title="Səbətiniz boşdur" text="Sevdiyiniz məkandan məhsul əlavə edin." action={<Button title="Məkanlara bax" size="md" onPress={() => router.replace('/buyer')} />} />
      </Screen>
    );

  return (
    <Screen
      back
      title={storeName ?? 'Səbət'}
      right={<Text onPress={clear} style={{ color: colors.danger, fontWeight: '600' }}>Təmizlə</Text>}
      footer={<Button title="Sifarişi rəsmiləşdir" disabled={belowMin || (store && !store.isOpenNow)} onPress={() => router.push('/buyer/checkout')} right={<Text style={{ color: '#fff', fontWeight: '800', marginLeft: 8 }}>· {azn(subtotal + (store?.deliveryFee ?? 0))}</Text>} />}
    >
      {items.map((i) => (
        <Row key={i.productId} gap={space.md} style={{ paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <StoreImage uri={i.imageUrl} seed={i.name} tag={store?.tags[0]} style={{ width: 56, height: 56, borderRadius: radius.md }} emojiSize={24} />
          <View style={{ flex: 1 }}>
            <Text style={[font.body, { fontWeight: '600' }]}>{i.name}</Text>
            {i.note ? <Text style={font.small}>“{i.note}”</Text> : null}
            <Text style={{ color: colors.primary, fontWeight: '700', marginTop: 2 }}>{azn(i.price * i.quantity)}</Text>
          </View>
          <Stepper value={i.quantity} onChange={(q) => setQuantity(i.productId, q)} />
        </Row>
      ))}
      <View style={{ marginTop: space.xl }}>
        <SummaryLine label="Məhsullar" value={azn(subtotal)} />
        <SummaryLine label="Çatdırılma" value={store ? azn(store.deliveryFee) : '—'} />
        <SummaryLine label="Cəmi" value={azn(subtotal + (store?.deliveryFee ?? 0))} bold />
        {belowMin && store && (
          <Text style={{ color: colors.danger, marginTop: space.sm }}>
            Minimum sifariş {azn(store.minOrder)}. Daha {azn(store.minOrder - subtotal)} əlavə edin.
          </Text>
        )}
        {store && !store.isOpenNow && <Text style={{ color: colors.danger, marginTop: space.sm }}>Məkan hazırda bağlıdır.</Text>}
      </View>
    </Screen>
  );
}
