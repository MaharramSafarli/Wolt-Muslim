import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useBuyerLocation } from '@/components/BuyerBits';
import { Screen } from '@/components/Screen';
import { Button, Card, ErrorText, Input, ListItem, Row, SummaryLine } from '@/components/ui';
import { api } from '@/lib/api';
import { azn } from '@/lib/format';
import type { Order, StoreDetail } from '@/lib/types';
import { cartSubtotal, useCart } from '@/store/cart';
import { colors, font, space } from '@/theme';

export default function Checkout() {
  const qc = useQueryClient();
  const { items, storeId, clear } = useCart();
  const { location } = useBuyerLocation();
  const { data: store } = useQuery({
    queryKey: ['store', storeId, location?.lat, location?.lng],
    queryFn: () => api.get<StoreDetail>(`/stores/${storeId}?lat=${location!.lat}&lng=${location!.lng}`),
    enabled: !!storeId && !!location,
  });
  const [note, setNote] = useState('');
  const [details, setDetails] = useState(location?.details ?? '');
  const [promo, setPromo] = useState('');
  const [discount, setDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const subtotal = cartSubtotal(items);
  const fee = store?.deliveryFee ?? 0;
  const total = subtotal + fee - (discount?.amount ?? 0);

  const applyPromo = async () => {
    setPromoError(null);
    try {
      const r = await api.post<{ valid: boolean; code?: string; discount?: number; message?: string }>('/promo/validate', { code: promo, subtotal });
      if (r.valid) setDiscount({ code: r.code!, amount: r.discount! });
      else {
        setDiscount(null);
        setPromoError(r.message ?? 'Etibarsız kod');
      }
    } catch (e) {
      setPromoError((e as Error).message);
    }
  };

  const place = async () => {
    if (!location || !storeId) return;
    setLoading(true);
    setError(null);
    try {
      const order = await api.post<Order>('/orders', {
        storeId,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, note: i.note })),
        address: { street: location.street, details: details || undefined, lat: location.lat, lng: location.lng },
        note: note || undefined,
        promoCode: discount?.code,
      });
      clear();
      qc.invalidateQueries({ queryKey: ['orders'] });
      router.dismissAll();
      router.replace({ pathname: '/order/[id]', params: { id: order.id } });
    } catch (e) {
      setError(e);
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
          <Button title={`Sifariş ver · ${azn(total)}`} loading={loading} disabled={!location || !items.length || (store && !store.delivers)} onPress={place} />
        </>
      }
    >
      <Text style={[font.h3, { marginBottom: space.sm }]}>Çatdırılma</Text>
      <Card style={{ padding: 0, marginBottom: space.md }}>
        <ListItem icon="location" title={location?.street ?? 'Ünvan seçin'} subtitle={location?.label} onPress={() => router.push('/buyer/addresses')} />
      </Card>
      <Input placeholder="Mənzil, mərtəbə, giriş" value={details} onChangeText={setDetails} />
      <Input placeholder="Kuryer üçün qeyd (məs. zəng etməyin)" value={note} onChangeText={setNote} />
      {store && !store.delivers && <Text style={{ color: colors.danger, marginBottom: space.md }}>Bu ünvana çatdırılma yoxdur.</Text>}
      {store && <Text style={[font.small, { marginBottom: space.lg }]}>⏱ Təxmini çatdırılma {store.etaRange[0]}–{store.etaRange[1]} dəq</Text>}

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
        <Button title="Tətbiq et" variant="secondary" size="lg" disabled={!promo} onPress={applyPromo} />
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
