import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Button, Empty, Row, Screen, Stepper, StoreImage, SummaryLine, azn, colors, font, radius, space, storeCard, useRow, useTariff, type Store } from '@halalgo/shared';
import { useBuyerLocation } from '@/components/data';
import { cartSubtotal, useCart } from '@/store/cart';

export default function Cart() {
  const { items, storeId, storeName, setQuantity, clear } = useCart();
  const { coords } = useBuyerLocation();
  const tariff = useTariff();
  const { data: raw } = useRow<Store>('stores', storeId);
  const store = raw ? storeCard(raw, coords, tariff) : null;
  const subtotal = cartSubtotal(items);
  const belowMin = store ? subtotal < store.minOrder : false;

  if (!items.length)
    return (
      <Screen back title="Səbət" scroll={false}>
        <Empty icon="bag-outline" title="Səbətiniz boşdur" text="Sevdiyiniz məkandan məhsul əlavə edin." action={<Button title="Məkanlara bax" size="md" onPress={() => router.replace('/')} />} />
      </Screen>
    );

  return (
    <Screen
      back
      title={storeName ?? 'Səbət'}
      right={<Text onPress={clear} style={{ color: colors.danger, fontWeight: '600' }}>Təmizlə</Text>}
      footer={<Button title={`Sifarişi rəsmiləşdir · ${azn(subtotal + (store?.fee ?? 0))}`} disabled={belowMin || !store?.openNow} onPress={() => router.push('/checkout')} />}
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
        <SummaryLine label="Çatdırılma" value={store ? azn(store.fee) : '—'} />
        <SummaryLine label="Cəmi" value={azn(subtotal + (store?.fee ?? 0))} bold />
        {belowMin && store && <Text style={{ color: colors.danger, marginTop: space.sm }}>Minimum sifariş {azn(store.minOrder)}. Daha {azn(store.minOrder - subtotal)} əlavə edin.</Text>}
        {store && !store.openNow && <Text style={{ color: colors.danger, marginTop: space.sm }}>Məkan hazırda bağlıdır.</Text>}
      </View>
    </Screen>
  );
}
