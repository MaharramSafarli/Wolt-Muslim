import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Badge, Button, Card, Chip, Empty, Loading, Row } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, vehicleEmoji, vehicleLabel } from '@/lib/format';
import type { CourierProfile, Role, User } from '@/lib/types';
import { font, space } from '@/theme';

type AdminUser = User & { courier: CourierProfile | null };
const ROLE: Record<Role, string> = { BUYER: 'Müştəri', COURIER: 'Kuryer', SELLER: 'Satıcı', ADMIN: 'Admin' };

export default function AdminUsers() {
  const qc = useQueryClient();
  const [role, setRole] = useState<Role>('COURIER');
  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ['admin', 'users', role], queryFn: () => api.get<AdminUser[]>(`/admin/users?role=${role}`) });
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/admin/users/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
  const sorted = [...(data ?? [])].sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING'));

  return (
    <Screen title="İstifadəçilər" onRefresh={refetch} refreshing={isRefetching}>
      <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
        {(Object.keys(ROLE) as Role[]).map((r) => (
          <Chip key={r} label={ROLE[r]} active={role === r} onPress={() => setRole(r)} />
        ))}
      </Row>
      {isLoading ? (
        <Loading />
      ) : !sorted.length ? (
        <Empty icon="people-outline" title="İstifadəçi yoxdur" />
      ) : (
        sorted.map((u) => (
          <Card key={u.id} style={{ marginBottom: space.md }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{u.name}</Text>
                <Text style={font.small}>
                  {u.phone} · {dateTime(u.createdAt)}
                </Text>
                {u.courier && (
                  <Text style={font.small}>
                    {vehicleEmoji[u.courier.vehicle]} {vehicleLabel[u.courier.vehicle]} · {u.courier.isOnline ? '🟢 onlayn' : 'oflayn'}
                  </Text>
                )}
              </View>
              <Badge label={u.status === 'ACTIVE' ? 'Aktiv' : u.status === 'PENDING' ? 'Təsdiq gözləyir' : 'Bloklanıb'} tone={u.status === 'ACTIVE' ? 'success' : u.status === 'PENDING' ? 'warning' : 'danger'} />
            </Row>
            {u.role !== 'ADMIN' && (
              <Row gap={space.sm} style={{ marginTop: space.md, flexWrap: 'wrap' }}>
                <Button title="Zəng" icon="call" size="sm" variant="secondary" onPress={() => Linking.openURL(`tel:${u.phone}`)} />
                {u.status !== 'ACTIVE' && <Button title={u.status === 'PENDING' ? 'Təsdiqlə' : 'Blokdan çıxar'} size="sm" onPress={() => setStatus.mutate({ id: u.id, status: 'ACTIVE' })} />}
                {u.status !== 'BLOCKED' && <Button title="Blokla" size="sm" variant="danger" onPress={() => setStatus.mutate({ id: u.id, status: 'BLOCKED' })} />}
              </Row>
            )}
          </Card>
        ))
      )}
    </Screen>
  );
}
