import { collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Chip, ErrorText, IconButton, Input, OrderCard, ProfileScreen, Row, Toggle, azn, colors, db, font, parseAzn, space, useQueryDocs, type Order, type PromoCode } from '@halalgo/shared';

export default function AdminMore() {
  const [section, setSection] = useState<'promos' | 'orders'>('promos');
  const promos = useQueryDocs<PromoCode>(query(collection(db, 'promoCodes')), 'promos');
  const orders = useQueryDocs<Order>(section === 'orders' ? query(collection(db, 'orders'), orderBy('placedAt', 'desc'), limit(100)) : null, `all-orders-${section}`);
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('');
  const [min, setMin] = useState('');
  const [error, setError] = useState<Error | null>(null);

  const create = async () => {
    setError(null);
    const pct = Number(percent);
    if (!(pct >= 1 && pct <= 100)) return setError(new Error('Endirim 1–100% olmalıdır'));
    try {
      await setDoc(doc(db, 'promoCodes', code.trim().toUpperCase()), { percentOff: pct, minSubtotal: min ? parseAzn(min) : 0, isActive: true, createdAt: serverTimestamp() });
      setCode('');
      setPercent('');
      setMin('');
    } catch (e) {
      setError(e as Error);
    }
  };

  return (
    <ProfileScreen subtitle="Admin">
      <Row gap={space.sm} style={{ marginBottom: space.lg }}>
        <Chip label="Promo kodlar" active={section === 'promos'} onPress={() => setSection('promos')} />
        <Chip label="Bütün sifarişlər" active={section === 'orders'} onPress={() => setSection('orders')} />
      </Row>
      {section === 'promos' ? (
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
            <Card key={p.id} style={{ marginBottom: space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={font.h3}>{p.id}</Text>
                  <Text style={font.small}>
                    {p.percentOff ? `${p.percentOff}%` : azn(p.amountOff ?? 0)} · min {azn(p.minSubtotal)}
                  </Text>
                </View>
                <Toggle value={p.isActive} onChange={(v) => updateDoc(doc(db, 'promoCodes', p.id), { isActive: v })} />
                <IconButton icon="trash-outline" size={34} color={colors.danger} onPress={() => deleteDoc(doc(db, 'promoCodes', p.id))} />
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
