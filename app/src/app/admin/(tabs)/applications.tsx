import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Text } from 'react-native';
import { Screen } from '@/components/Screen';
import { Badge, Button, Card, Chip, Empty, Loading, Row } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { font, space } from '@/theme';

export interface Application {
  id: string;
  businessName: string;
  contactName: string;
  phone: string;
  email: string | null;
  address: string;
  category: string;
  message: string | null;
  status: 'NEW' | 'CONTACTED' | 'APPROVED' | 'REJECTED';
  adminNote: string | null;
  createdAt: string;
}

const LABEL = { NEW: 'Yeni', CONTACTED: 'Əlaqə saxlanılıb', APPROVED: 'Təsdiqlənib', REJECTED: 'Rədd edilib' } as const;
const TONE = { NEW: 'warning', CONTACTED: 'info', APPROVED: 'success', REJECTED: 'danger' } as const;

export default function Applications() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>('');
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['admin', 'applications', filter],
    queryFn: () => api.get<Application[]>(`/admin/applications${filter ? `?status=${filter}` : ''}`),
  });
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/admin/applications/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });

  return (
    <Screen title="Tərəfdaş müraciətləri" onRefresh={refetch} refreshing={isRefetching}>
      <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
        <Chip label="Hamısı" active={!filter} onPress={() => setFilter('')} />
        {(Object.keys(LABEL) as (keyof typeof LABEL)[]).map((k) => (
          <Chip key={k} label={LABEL[k]} active={filter === k} onPress={() => setFilter(k)} />
        ))}
      </Row>
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
        <Empty icon="mail-open-outline" title="Müraciət yoxdur" />
      ) : (
        data.map((a) => (
          <Card key={a.id} style={{ marginBottom: space.md }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={[font.h3, { flex: 1 }]}>{a.businessName}</Text>
              <Badge label={LABEL[a.status]} tone={TONE[a.status]} />
            </Row>
            <Text style={[font.small, { marginTop: 4 }]}>
              {a.category} · {dateTime(a.createdAt)}
            </Text>
            <Text style={[font.body, { marginTop: space.sm }]}>👤 {a.contactName} · {a.phone}</Text>
            {a.email ? <Text style={font.body}>✉️ {a.email}</Text> : null}
            <Text style={font.body}>📍 {a.address}</Text>
            {a.message ? <Text style={[font.small, { marginTop: 6 }]}>“{a.message}”</Text> : null}
            <Row gap={space.sm} style={{ marginTop: space.md, flexWrap: 'wrap' }}>
              <Button title="Zəng" icon="call" size="sm" variant="secondary" onPress={() => Linking.openURL(`tel:${a.phone}`)} />
              <Button title="WhatsApp" icon="logo-whatsapp" size="sm" variant="secondary" onPress={() => Linking.openURL(`https://wa.me/${a.phone.replace('+', '')}`)} />
              {a.status === 'NEW' && <Button title="Əlaqə saxlanıldı" size="sm" variant="secondary" onPress={() => update.mutate({ id: a.id, status: 'CONTACTED' })} />}
              {a.status !== 'APPROVED' && a.status !== 'REJECTED' && (
                <>
                  <Button title="Hesab aç" icon="checkmark" size="sm" onPress={() => router.push({ pathname: '/admin/approve/[id]', params: { id: a.id } })} />
                  <Button title="Rədd et" size="sm" variant="danger" onPress={() => update.mutate({ id: a.id, status: 'REJECTED' })} />
                </>
              )}
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}
