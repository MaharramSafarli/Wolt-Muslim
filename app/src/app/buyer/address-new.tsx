import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { AppMap } from '@/components/map';
import { Screen } from '@/components/Screen';
import { Button, Chip, ErrorText, Input, Row } from '@/components/ui';
import { DEFAULT_LOCATION } from '@/config';
import { api } from '@/lib/api';
import { getDeviceLocation, reverseGeocode } from '@/lib/geo';
import type { Address } from '@/lib/types';
import { useDelivery } from '@/store/delivery';
import { font, space } from '@/theme';

export default function NewAddress() {
  const qc = useQueryClient();
  const setLocation = useDelivery((s) => s.setLocation);
  const [point, setPoint] = useState(DEFAULT_LOCATION);
  const [street, setStreet] = useState('');
  const [details, setDetails] = useState('');
  const [label, setLabel] = useState('Ev');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const pick = async (p: { lat: number; lng: number }) => {
    setPoint(p);
    const s = await reverseGeocode(p.lat, p.lng);
    if (s) setStreet(s);
  };

  const useMyLocation = async () => {
    setLocating(true);
    const p = await getDeviceLocation();
    setLocating(false);
    if (p) pick(p);
    else setError(new Error('Məkanınızı təyin etmək mümkün olmadı. Xəritədə seçin.'));
  };

  useEffect(() => {
    useMyLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setLoading(true);
    setError(null);
    try {
      const a = await api.post<Address>('/addresses', { label, street, details: details || undefined, lat: point.lat, lng: point.lng });
      qc.invalidateQueries({ queryKey: ['addresses'] });
      setLocation({ addressId: a.id, label: a.label, street: a.street, details: a.details, lat: a.lat, lng: a.lng });
      router.back();
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen back title="Yeni ünvan" contentStyle={{ padding: 0 }} footer={<Button title="Ünvanı yadda saxla" loading={loading} disabled={street.length < 3} onPress={save} />}>
      <AppMap markers={[{ id: 'pin', lat: point.lat, lng: point.lng, kind: 'pin' }]} fit={false} center={point} zoom={16} onPick={pick} height={280} />
      <Text style={[font.small, { paddingHorizontal: space.lg, paddingTop: space.sm }]}>Dəqiq yeri seçmək üçün xəritəyə toxunun.</Text>
      <Row style={{ padding: space.lg, paddingBottom: 0 }}>
        <Button title="Mənim məkanım" icon="locate" variant="secondary" size="sm" loading={locating} onPress={useMyLocation} />
      </Row>
      <Row gap={space.sm} style={{ padding: space.lg }}>
        {['Ev', 'İş', 'Digər'].map((l) => (
          <Chip key={l} label={l} active={label === l} onPress={() => setLabel(l)} />
        ))}
      </Row>
      <Row style={{ paddingHorizontal: space.lg, flexDirection: 'column', alignItems: 'stretch' }}>
        <Input label="Küçə və ev" value={street} onChangeText={setStreet} placeholder="Nizami küç. 10" />
        <Input label="Mənzil, mərtəbə, giriş" value={details} onChangeText={setDetails} placeholder="Mənzil 5, 2-ci mərtəbə" />
        <ErrorText error={error} />
      </Row>
    </Screen>
  );
}
