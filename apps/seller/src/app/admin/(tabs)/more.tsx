import { useState } from 'react';
import { Text, View } from 'react-native';
import { TariffEditor } from '@/lib/TariffEditor';
import { Button, Card, Chip, ErrorText, IconButton, Input, OrderCard, ProfileScreen, Row, Toggle, attempt, azn, colors, deleteRows, errorMessage, font, insertOnly, parseAzn, space, supabase, updateRow, useRows, type Order, type PromoCode } from '@halalgo/shared';

export default function AdminMore() {
  const [section, setSection] = useState<'tariff' | 'promos' | 'orders'>('tariff');
  const promos = useRows<PromoCode>({ table: 'promo_codes', order: { column: 'created_at', ascending: false } });
  const orders = useRows<Order>(section === 'orders' ? { table: 'orders', order: { column: 'placed_at', ascending: false }, limit: 100 } : null);
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('');
  const [min, setMin] = useState('');
  const [error, setError] = useState<Error | null>(null);

  const create = async () => {
    setError(null);
    const pct = Number(percent);
    if (!(pct >= 1 && pct <= 100)) return setError(new Error('Endirim 1–100% olmalıdır'));
    try {
      await insertOnly(supabase, 'promo_codes', { code: code.trim().toUpperCase(), percentOff: pct, minSubtotal: min ? parseAzn(min) : 0, isActive: true });
      setCode('');
      setPercent('');
      setMin('');
    } catch (e) {
      setError(new Error(errorMessage(e)));
    }
  };

  return (
    <ProfileScreen subtitle="Admin">
      <Row gap={space.sm} style={{ marginBottom: space.lg, flexWrap: 'wrap' }}>
        <Chip label="Qiymətlər" active={section === 'tariff'} onPress={() => setSection('tariff')} />
        <Chip label="Promo kodlar" active={section === 'promos'} onPress={() => setSection('promos')} />
        <Chip label="Bütün sifarişlər" active={section === 'orders'} onPress={() => setSection('orders')} />
      </Row>
      {section === 'tariff' ? (
        <TariffEditor />
      ) : section === 'promos' ? (
        <View style={{ marginBottom: space.xl }}>
          <Card style={{ marginBottom: space.md }}>
            <Text style={[font.h3, { marginBottom: space.md }]}>Yeni promo kod</Text>
            <Input placeholder="KOD" value={code} onChangeText={setCode} autoCapitalize="characters" />
            <Row gap={space.md}>
              <Input placeholder="Endirim %" value={percent} onChangeText={setPercent} keyboardType="number-pad" style={{ minWidth: 120 }} />
              <Input placeholder="Min. məbləğ ₼" value={min} onChangeText={setMin} keyboardType="decimal-pad" style={{ minWidth: 120 }} />
            </Row>
            <ErrorText error={error} />
            <Button title="Yarat" size="md" disabled={code.trim().length < 3 || !percent} onPress={create} />
          </Card>
          {promos.data.map((p) => (
            <Card key={p.code} style={{ marginBottom: space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={font.h3}>{p.code}</Text>
                  <Text style={font.small}>
                    {p.percentOff ? `${p.percentOff}%` : azn(p.amountOff ?? 0)} · min {azn(p.minSubtotal)}
                  </Text>
                </View>
                <Toggle value={p.isActive} onChange={(v) => attempt(updateRow(supabase, 'promo_codes', p.code, { isActive: v }, 'code'))} />
                <IconButton icon="trash-outline" size={34} color={colors.danger} onPress={() => attempt(deleteRows(supabase, 'promo_codes', { code: p.code }))} />
              </Row>
            </Card>
          ))}
        </View>
      ) : (
        <View style={{ marginBottom: space.xl }}>{orders.data.map((o) => <OrderCard key={o.id} order={o} showStore />)}</View>
      )}
    </ProfileScreen>
  );
}
