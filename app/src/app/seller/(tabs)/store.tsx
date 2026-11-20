import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { ImagePickerField } from '@/components/ImagePickerField';
import { AppMap } from '@/components/map';
import { Screen } from '@/components/Screen';
import { Button, Card, ErrorText, Input, Loading, Row } from '@/components/ui';
import { api } from '@/lib/api';
import { aznInput, parseAzn } from '@/lib/format';
import type { SellerStore } from '@/lib/types';
import { colors, font, space } from '@/theme';

export default function StoreSettings() {
  const qc = useQueryClient();
  const { data: store, isLoading } = useQuery({ queryKey: ['seller', 'store'], queryFn: () => api.get<SellerStore>('/seller/store') });
  const [f, setF] = useState<Record<string, string>>({});
  const [logoUrl, setLogo] = useState<string | null>(null);
  const [coverUrl, setCover] = useState<string | null>(null);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!store) return;
    setF({
      name: store.name,
      description: store.description,
      tags: store.tags.join(', '),
      phone: store.phone ?? '',
      address: store.address,
      deliveryFee: aznInput(store.deliveryFee),
      minOrder: aznInput(store.minOrder),
      avgPrepMinutes: String(store.avgPrepMinutes),
      opensAt: store.opensAt,
      closesAt: store.closesAt,
    });
    setLogo(store.logoUrl);
    setCover(store.coverUrl);
    setPoint({ lat: store.lat, lng: store.lng });
  }, [store]);

  if (isLoading || !store) return <Loading />;
  const set = (k: string) => (v: string) => (setSaved(false), setF((s) => ({ ...s, [k]: v })));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.patch('/seller/store', {
        name: f.name,
        description: f.description,
        tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
        phone: f.phone,
        address: f.address,
        deliveryFee: parseAzn(f.deliveryFee),
        minOrder: parseAzn(f.minOrder),
        avgPrepMinutes: Number(f.avgPrepMinutes),
        opensAt: f.opensAt,
        closesAt: f.closesAt,
        logoUrl,
        coverUrl,
        ...(point ?? {}),
      });
      qc.invalidateQueries({ queryKey: ['seller'] });
      setSaved(true);
    } catch (e) {
      setError(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen title="Məkan" footer={<Button title={saved ? 'Yadda saxlanıldı ✓' : 'Yadda saxla'} loading={saving} onPress={save} />} contentStyle={{ maxWidth: 640, width: '100%', alignSelf: 'center' }}>
      <ImagePickerField label="Örtük şəkli" value={coverUrl} onChange={(v) => (setSaved(false), setCover(v))} aspect={[16, 8]} />
      <ImagePickerField label="Loqo" value={logoUrl} onChange={(v) => (setSaved(false), setLogo(v))} aspect={[1, 1]} height={100} />
      <Input label="Ad" value={f.name} onChangeText={set('name')} />
      <Input label="Təsvir" value={f.description} onChangeText={set('description')} multiline />
      <Input label="Teqlər (vergüllə)" value={f.tags} onChangeText={set('tags')} placeholder="Kabab, Azərbaycan mətbəxi" />
      <Input label="Telefon" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Row gap={space.md}>
        <Input label="Açılır" value={f.opensAt} onChangeText={set('opensAt')} placeholder="09:00" style={{ minWidth: 120 }} />
        <Input label="Bağlanır" value={f.closesAt} onChangeText={set('closesAt')} placeholder="23:00" style={{ minWidth: 120 }} />
      </Row>
      <Row gap={space.md}>
        <Input label="Çatdırılma (₼)" value={f.deliveryFee} onChangeText={set('deliveryFee')} keyboardType="decimal-pad" style={{ minWidth: 100 }} />
        <Input label="Min. sifariş (₼)" value={f.minOrder} onChangeText={set('minOrder')} keyboardType="decimal-pad" style={{ minWidth: 100 }} />
        <Input label="Hazırlıq (dəq)" value={f.avgPrepMinutes} onChangeText={set('avgPrepMinutes')} keyboardType="number-pad" style={{ minWidth: 80 }} />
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
