import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, ErrorText, Input, ListItem, Row, Screen, SummaryLine, azn, checkPromo, colors, errorMessage, font, placeOrder, space, storeCard, supabase, useAuth, useRow, useTariff, type Store } from '@halalgo/shared';
import { useBuyerLocation } from '@/components/data';
import { cartSubtotal, useCart } from '@/store/cart';

export default function Checkout() {
  const { items, storeId, clear } = useCart();
  const user = useAuth((s) => s.user);
  const { location, coords } = useBuyerLocation();
  const tariff = useTariff();
  const { data: raw } = useRow<Store>('stores', storeId);
  const store = raw ? storeCard(raw, coords, tariff) : null;
  const [note, setNote] = useState('');
  const [details, setDetails] = useState(location?.details ?? '');
  const [promo, setPromo] = useState('');
  const [discount, setDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const subtotal = cartSubtotal(items);
  const fee = store?.fee ?? 0;
  const total = subtotal + fee - (discount?.amount ?? 0);

  const applyPromo = async () => {
    setPromoError(null);
    try {
      const r = await checkPromo(supabase, promo, subtotal);
      if (r.valid) setDiscount({ code: r.code, amount: r.discount });
      else {
        setDiscount(null);
        setPromoError(r.message);
      }
    } catch (e) {
      setPromoError(errorMessage(e));
    }
  };

  const place = async () => {
    if (!location || !storeId || !user) return;
    setLoading(true);
    setError(null);
    try {
      const r = await placeOrder(supabase, {
        storeId,
        storeLocation: store ? { lat: store.lat, lng: store.lng } : undefined,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, note: i.note })),
        address: { street: location.street, details: details || undefined, lat: location.lat, lng: location.lng },
        note: note || undefined,
        promoCode: discount?.code,
      });
      clear();
      router.dismissAll();
      router.replace({ pathname: '/order/[id]', params: { id: r.id } });
    } catch (e) {
      setError(new Error(errorMessage(e)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      back
      title="Sifarişi rəsmiləşdir"
      footer={
        <>
          <ErrorText error={error} />
          <Button title={`Sifariş ver · ${azn(total)}`} loading={loading} disabled={!location || !items.length || (store ? !store.delivers : true)} onPress={place} />
        </>
      }
    >
      <Text style={[font.h3, { marginBottom: space.sm }]}>Çatdırılma</Text>
      <Card style={{ padding: 0, marginBottom: space.md }}>
        <ListItem icon="location" title={location?.street ?? 'Ünvan seçin'} subtitle={location?.label} onPress={() => router.push('/addresses')} />
      </Card>
      <Input placeholder="Mənzil, mərtəbə, giriş" value={details} onChangeText={setDetails} />
      <Input placeholder="Kuryer üçün qeyd (məs. zəng etməyin)" value={note} onChangeText={setNote} />
      {store && !store.delivers && <Text style={{ color: colors.danger, marginBottom: space.md }}>Bu ünvana çatdırılma yoxdur.</Text>}
      {store && (
        <Text style={[font.small, { marginBottom: space.lg }]}>
          ⏱ Təxmini çatdırılma {store.eta[0]}–{store.eta[1]} dəq
        </Text>
      )}

      <Text style={[font.h3, { marginBottom: space.sm }]}>Ödəniş</Text>
      <Card style={{ marginBottom: space.lg, borderColor: colors.primary, borderWidth: 2 }}>
        <Row gap={space.md}>
          <Text style={{ fontSize: 24 }}>💵</Text>
          <View style={{ flex: 1 }}>
            <Text style={font.h3}>Nağd</Text>
            <Text style={font.small}>Kuryerə çatdırılma zamanı ödəyin</Text>
          </View>
        </Row>
      </Card>

      <Text style={[font.h3, { marginBottom: space.sm }]}>Promo kod</Text>
      <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Input placeholder="Kodu daxil edin" value={promo} onChangeText={setPromo} autoCapitalize="characters" error={promoError} />
        </View>
        <Button title="Tətbiq et" variant="secondary" disabled={!promo} onPress={applyPromo} />
      </Row>

      <View style={{ marginTop: space.md }}>
        <SummaryLine label="Məhsullar" value={azn(subtotal)} />
        <SummaryLine label="Çatdırılma" value={azn(fee)} />
        {discount && <SummaryLine label={`Endirim (${discount.code})`} value={`−${azn(discount.amount)}`} style={{ color: colors.success }} />}
        <SummaryLine label="Cəmi" value={azn(total)} bold />
      </View>
    </Screen>
  );
}
