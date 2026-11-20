import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { OrderCard } from '@/components/OrderCard';
import { ProfileScreen } from '@/components/ProfileScreen';
import { Button, Card, Chip, ErrorText, Input, Row, Toggle } from '@/components/ui';
import { api } from '@/lib/api';
import { azn, parseAzn } from '@/lib/format';
import type { Order } from '@/lib/types';
import { font, space } from '@/theme';

interface Promo {
  id: string;
  code: string;
  percentOff: number | null;
  amountOff: number | null;
  minSubtotal: number;
  isActive: boolean;
}

export default function AdminMore() {
  const qc = useQueryClient();
  const [section, setSection] = useState<'promos' | 'orders'>('promos');
  const promos = useQuery({ queryKey: ['admin', 'promos'], queryFn: () => api.get<Promo[]>('/admin/promos') });
  const orders = useQuery({ queryKey: ['admin', 'orders', 'all'], queryFn: () => api.get<Order[]>('/admin/orders'), enabled: section === 'orders' });
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('');
  const [min, setMin] = useState('');
  const create = useMutation({
    mutationFn: () => api.post('/admin/promos', { code, percentOff: Number(percent), minSubtotal: min ? parseAzn(min) : 0 }),
    onSuccess: () => {
      setCode('');
      setPercent('');
      setMin('');
      qc.invalidateQueries({ queryKey: ['admin', 'promos'] });
    },
  });
  const toggle = useMutation({
    mutationFn: (p: Promo) => api.patch(`/admin/promos/${p.id}`, { isActive: !p.isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'promos'] }),
  });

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
            <ErrorText error={create.error} />
            <Button title="Yarat" size="md" disabled={!code || !percent} loading={create.isPending} onPress={() => create.mutate()} />
          </Card>
          {promos.data?.map((p) => (
            <Card key={p.id} style={{ marginBottom: space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View>
                  <Text style={font.h3}>{p.code}</Text>
                  <Text style={font.small}>
                    {p.percentOff ? `${p.percentOff}%` : azn(p.amountOff ?? 0)} · min {azn(p.minSubtotal)}
                  </Text>
                </View>
                <Toggle value={p.isActive} onChange={() => toggle.mutate(p)} />
              </Row>
            </Card>
          ))}
        </View>
      ) : (
        <View style={{ marginBottom: space.xl }}>{orders.data?.map((o) => <OrderCard key={o.id} order={o} showStore />)}</View>
      )}
    </ProfileScreen>
  );
}
