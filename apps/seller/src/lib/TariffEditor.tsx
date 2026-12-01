import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import {
  Button, Card, ErrorText, Input, Row, azn, aznInput, colors, courierPay, deliveryFee, errorMessage, font, parseAzn, space, supabase,
  updateRow, useTariff, type DeliveryTariff,
} from '@halalgo/shared';

const num = (s: string) => parseFloat(s.replace(',', '.'));
const PREVIEW_KM = [1, 2, 3, 5, 8];

/** Admin: delivery prices for customers and pay for couriers (applies to new orders). */
export function TariffEditor() {
  const tariff = useTariff();
  const [f, setF] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const load = (t: DeliveryTariff) =>
    setF({
      baseFee: aznInput(t.baseFee), includedKm: String(t.includedKm), perKmFee: aznInput(t.perKmFee), maxFee: aznInput(t.maxFee),
      maxDistanceKm: String(t.maxDistanceKm), courierBase: aznInput(t.courierBase), courierPerKm: aznInput(t.courierPerKm),
    });
  useEffect(() => load(tariff), [JSON.stringify(tariff)]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: string) => (v: string) => (setSaved(false), setF((s) => ({ ...s, [k]: v })));

  const draft: DeliveryTariff = {
    baseFee: parseAzn(f.baseFee ?? '') || 0,
    includedKm: num(f.includedKm ?? '') || 0,
    perKmFee: parseAzn(f.perKmFee ?? '') || 0,
    maxFee: parseAzn(f.maxFee ?? '') || 0,
    maxDistanceKm: num(f.maxDistanceKm ?? '') || 0,
    courierBase: parseAzn(f.courierBase ?? '') || 0,
    courierPerKm: parseAzn(f.courierPerKm ?? '') || 0,
  };

  const save = async () => {
    setError(null);
    if (draft.maxDistanceKm < 0.5) return setError(new Error('Maksimum məsafə ən azı 0,5 km olmalıdır'));
    setSaving(true);
    try {
      await updateRow(supabase, 'delivery_settings', 'true', { ...draft, updatedAt: new Date() });
      setSaved(true);
    } catch (e) {
      setError(new Error(errorMessage(e)));
    } finally {
      setSaving(false);
    }
  };

  const cell = { flex: 1, textAlign: 'right' as const, fontSize: 13 };
  return (
    <View style={{ marginBottom: space.xl }}>
      <Card style={{ marginBottom: space.md }}>
        <Text style={[font.h3, { marginBottom: space.xs }]}>Müştəri üçün çatdırılma haqqı</Text>
        <Text style={[font.small, { marginBottom: space.md }]}>İlk kilometrlər üçün sabit qiymət, sonra hər km üçün əlavə. Yeni sifarişlərə tətbiq olunur.</Text>
        <Row gap={space.md}>
          <Input label="Başlanğıc ₼" value={f.baseFee} onChangeText={set('baseFee')} keyboardType="decimal-pad" style={{ minWidth: 95 }} />
          <Input label="Daxildir, km" value={f.includedKm} onChangeText={set('includedKm')} keyboardType="decimal-pad" style={{ minWidth: 95 }} />
        </Row>
        <Row gap={space.md}>
          <Input label="Hər əlavə km ₼" value={f.perKmFee} onChangeText={set('perKmFee')} keyboardType="decimal-pad" style={{ minWidth: 95 }} />
          <Input label="Maksimum ₼" value={f.maxFee} onChangeText={set('maxFee')} keyboardType="decimal-pad" style={{ minWidth: 95 }} />
        </Row>
        <Input label="Maksimum çatdırılma məsafəsi, km" value={f.maxDistanceKm} onChangeText={set('maxDistanceKm')} keyboardType="decimal-pad" />
      </Card>

      <Card style={{ marginBottom: space.md }}>
        <Text style={[font.h3, { marginBottom: space.md }]}>Kuryerin qazancı</Text>
        <Row gap={space.md}>
          <Input label="Hər sifariş ₼" value={f.courierBase} onChangeText={set('courierBase')} keyboardType="decimal-pad" style={{ minWidth: 95 }} />
          <Input label="Hər km ₼" value={f.courierPerKm} onChangeText={set('courierPerKm')} keyboardType="decimal-pad" style={{ minWidth: 95 }} />
        </Row>
      </Card>

      <Card style={{ marginBottom: space.md }}>
        <Text style={[font.h3, { marginBottom: space.sm }]}>Nümunə</Text>
        <Row style={{ marginBottom: 6 }}>
          <Text style={[font.tiny, { width: 50 }]}>Məsafə</Text>
          <Text style={[font.tiny, cell]}>Müştəri</Text>
          <Text style={[font.tiny, cell]}>Kuryer</Text>
          <Text style={[font.tiny, cell]}>Qalır</Text>
        </Row>
        {PREVIEW_KM.map((km) => {
          const fee = deliveryFee(draft, km);
          const pay = courierPay(draft, km);
          return (
            <Row key={km} style={{ paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Text style={{ width: 50, fontSize: 13 }}>{km} km</Text>
              <Text style={cell}>{azn(fee)}</Text>
              <Text style={cell}>{azn(pay)}</Text>
              <Text style={[cell, { color: fee - pay < 0 ? colors.danger : colors.success, fontWeight: '700' }]}>{azn(fee - pay)}</Text>
            </Row>
          );
        })}
        <Text style={[font.tiny, { marginTop: space.sm }]}>"Qalır" = çatdırılma haqqından platformaya qalan (mənfi = siz əlavə ödəyirsiniz).</Text>
      </Card>

      <ErrorText error={error} />
      <Button title={saved ? 'Yadda saxlanıldı ✓' : 'Qiymətləri yadda saxla'} loading={saving} onPress={save} />
    </View>
  );
}
