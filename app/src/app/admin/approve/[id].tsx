import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { AppMap } from '@/components/map';
import { Screen } from '@/components/Screen';
import { Button, Card, Chip, ErrorText, Input, Row } from '@/components/ui';
import { DEFAULT_LOCATION } from '@/config';
import { api } from '@/lib/api';
import { parseAzn } from '@/lib/format';
import { colors, font, space } from '@/theme';
import type { Application } from '../(tabs)/applications';

/**
 * Creates a seller account + store. Opened from an application (id = application id)
 * or directly (id = "new") to add a seller who contacted you another way.
 */
export default function ApproveSeller() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const isNew = id === 'new';
  const { data: apps } = useQuery({ queryKey: ['admin', 'applications', ''], queryFn: () => api.get<Application[]>('/admin/applications'), enabled: !isNew });
  const app = apps?.find((a) => a.id === id);

  const [f, setF] = useState({ ownerName: '', phone: '', storeName: '', address: '', tags: '', deliveryFee: '1,99', minOrder: '5,00', password: '' });
  const [type, setType] = useState<'RESTAURANT' | 'STORE'>('RESTAURANT');
  const [point, setPoint] = useState(DEFAULT_LOCATION);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<{ phone: string; tempPassword: string | null; storeName: string } | null>(null);

  useEffect(() => {
    if (app) {
      setF((s) => ({ ...s, ownerName: app.contactName, phone: app.phone, storeName: app.businessName, address: app.address }));
      setType(/market|mağaza|aptek|çörək/i.test(app.category) ? 'STORE' : 'RESTAURANT');
    }
  }, [app]);
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      const body = {
        ownerName: f.ownerName,
        phone: f.phone,
        password: f.password || undefined,
        storeName: f.storeName,
        type,
        tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
        address: f.address,
        lat: point.lat,
        lng: point.lng,
        deliveryFee: parseAzn(f.deliveryFee),
        minOrder: parseAzn(f.minOrder),
      };
      const r = await api.post<{ user: { phone: string }; tempPassword: string | null; store: { name: string } }>(isNew ? '/admin/sellers' : `/admin/applications/${id}/approve`, body);
      qc.invalidateQueries({ queryKey: ['admin'] });
      setResult({ phone: r.user.phone, tempPassword: r.tempPassword, storeName: r.store.name });
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  if (result)
    return (
      <Screen back title="Hesab yaradıldı">
        <Card style={{ backgroundColor: colors.successSoft, borderWidth: 0 }}>
          <Text style={font.h2}>✅ {result.storeName}</Text>
          <Text style={[font.body, { marginTop: space.md }]}>Satıcıya bu giriş məlumatlarını göndərin:</Text>
          <Text style={[font.h3, { marginTop: space.sm }]}>Telefon: {result.phone}</Text>
          {result.tempPassword ? <Text style={font.h3}>Müvəqqəti şifrə: {result.tempPassword}</Text> : <Text style={font.h3}>Şifrə: təyin etdiyiniz şifrə</Text>}
          <Text style={[font.small, { marginTop: space.md }]}>Məkan bağlı vəziyyətdə yaradılıb. Satıcı menyunu əlavə edib məkanı açacaq.</Text>
        </Card>
        <Button title="Hazırdır" style={{ marginTop: space.lg }} onPress={() => router.back()} />
      </Screen>
    );

  return (
    <Screen back title={isNew ? 'Yeni satıcı' : 'Satıcı hesabı aç'} footer={<Button title="Hesab və məkan yarat" loading={loading} disabled={!f.ownerName || !f.phone || !f.storeName || !f.address} onPress={submit} />} contentStyle={{ maxWidth: 640, width: '100%', alignSelf: 'center' }}>
      <Input label="Sahibin adı" value={f.ownerName} onChangeText={set('ownerName')} />
      <Input label="Telefon (giriş üçün)" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Input label="Şifrə (boş qalsa avtomatik yaradılır)" value={f.password} onChangeText={set('password')} />
      <Input label="Məkanın adı" value={f.storeName} onChangeText={set('storeName')} />
      <Row gap={space.sm} style={{ marginBottom: space.md }}>
        <Chip label="🍽️ Restoran" active={type === 'RESTAURANT'} onPress={() => setType('RESTAURANT')} />
        <Chip label="🛒 Mağaza" active={type === 'STORE'} onPress={() => setType('STORE')} />
      </Row>
      <Input label="Teqlər (vergüllə)" value={f.tags} onChangeText={set('tags')} placeholder="Döner, Fast food" />
      <Row gap={space.md}>
        <Input label="Çatdırılma (₼)" value={f.deliveryFee} onChangeText={set('deliveryFee')} keyboardType="decimal-pad" style={{ minWidth: 130 }} />
        <Input label="Min. sifariş (₼)" value={f.minOrder} onChangeText={set('minOrder')} keyboardType="decimal-pad" style={{ minWidth: 130 }} />
      </Row>
      <Input label="Ünvan" value={f.address} onChangeText={set('address')} />
      <Text style={[font.small, { marginBottom: space.sm }]}>Məkanın yerini xəritədə seçin</Text>
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: space.lg }}>
        <AppMap markers={[{ id: 'store', ...point, kind: 'store' }]} fit={false} center={point} zoom={14} onPick={setPoint} height={240} />
      </Card>
      <ErrorText error={error} />
    </Screen>
  );
}
