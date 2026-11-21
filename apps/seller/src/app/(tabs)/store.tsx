import { doc, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { AppMap, Button, Card, ErrorText, Input, Loading, Row, Screen, aznInput, colors, db, font, parseAzn, space } from '@halalgo/shared';
import { ImageField } from '@/lib/ImageField';
import { useMyStore } from '@/lib/store';

export default function StoreSettings() {
  const { store, loading } = useMyStore();
  const [f, setF] = useState<Record<string, string>>({});
  const [logoUrl, setLogo] = useState<string | null>(null);
  const [coverUrl, setCover] = useState<string | null>(null);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const storeId = store?.id;

  useEffect(() => {
    if (!store) return;
    setF({
      name: store.name, description: store.description, tags: store.tags.join(', '), phone: store.phone ?? '', address: store.address,
      deliveryFee: aznInput(store.deliveryFee), minOrder: aznInput(store.minOrder), avgPrepMinutes: String(store.avgPrepMinutes), opensAt: store.opensAt, closesAt: store.closesAt,
    });
    setLogo(store.logoUrl);
    setCover(store.coverUrl);
    setPoint({ lat: store.lat, lng: store.lng });
  }, [storeId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading || !store) return <Loading />;
  const set = (k: string) => (v: string) => (setSaved(false), setF((s) => ({ ...s, [k]: v })));
  const hhmm = /^\d{2}:\d{2}$/;

  const save = async () => {
    if (!hhmm.test(f.opensAt) || !hhmm.test(f.closesAt)) return setError(new Error('İş saatı formatı: 09:00'));
    setSaving(true);
    setError(null);
    try {
      await updateDoc(doc(db, 'stores', store.id), {
        name: f.name.trim(),
        description: f.description.trim(),
        tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 8),
        phone: f.phone.trim() || null,
        address: f.address.trim(),
        deliveryFee: parseAzn(f.deliveryFee) || 0,
        minOrder: parseAzn(f.minOrder) || 0,
        avgPrepMinutes: Math.max(1, Number(f.avgPrepMinutes) || 15),
        opensAt: f.opensAt,
        closesAt: f.closesAt,
        logoUrl,
        coverUrl,
        ...(point ?? {}),
      });
      setSaved(true);
    } catch (e) {
      setError(e as Error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen title="Məkan" footer={<Button title={saved ? 'Yadda saxlanıldı ✓' : 'Yadda saxla'} loading={saving} onPress={save} />}>
      <ImageField label="Örtük şəkli" value={coverUrl} onChange={(v) => (setSaved(false), setCover(v))} storeId={store.id} aspect={[16, 8]} />
      <ImageField label="Loqo" value={logoUrl} onChange={(v) => (setSaved(false), setLogo(v))} storeId={store.id} aspect={[1, 1]} height={100} />
      <Input label="Ad" value={f.name} onChangeText={set('name')} />
      <Input label="Təsvir" value={f.description} onChangeText={set('description')} multiline />
      <Input label="Teqlər (vergüllə)" value={f.tags} onChangeText={set('tags')} placeholder="Kabab, Azərbaycan mətbəxi" />
      <Input label="Telefon" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Row gap={space.md}>
        <Input label="Açılır" value={f.opensAt} onChangeText={set('opensAt')} placeholder="09:00" style={{ minWidth: 120 }} />
        <Input label="Bağlanır" value={f.closesAt} onChangeText={set('closesAt')} placeholder="23:00" style={{ minWidth: 120 }} />
      </Row>
      <Row gap={space.md}>
        <Input label="Çatdırılma ₼" value={f.deliveryFee} onChangeText={set('deliveryFee')} keyboardType="decimal-pad" style={{ minWidth: 95 }} />
        <Input label="Min. sifariş ₼" value={f.minOrder} onChangeText={set('minOrder')} keyboardType="decimal-pad" style={{ minWidth: 95 }} />
        <Input label="Hazırlıq dəq" value={f.avgPrepMinutes} onChangeText={set('avgPrepMinutes')} keyboardType="number-pad" style={{ minWidth: 80 }} />
      </Row>
      <Input label="Ünvan" value={f.address} onChangeText={set('address')} />
      <Text style={[font.small, { marginBottom: space.sm }]}>Xəritədə məkanın yerinə toxunun</Text>
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: space.lg }}>
        {point && <AppMap markers={[{ id: 'store', ...point, kind: 'store' }]} fit={false} center={point} zoom={16} onPick={(p) => (setSaved(false), setPoint(p))} height={220} />}
      </Card>
      <ErrorText error={error} />
      {!store.isActive && <Text style={{ color: colors.danger }}>Məkan admin tərəfindən deaktiv edilib.</Text>}
    </Screen>
  );
}
