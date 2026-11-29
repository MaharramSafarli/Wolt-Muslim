import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Badge, Button, Card, Chip, Empty, ErrorText, Loading, Row, Screen, dateTime, errorMessage, font, setUserStatus, space, supabase, useRows, type Role, type User, type WithId } from '@halalgo/shared';

const ROLE: Record<Role, string> = { COURIER: 'Kuryer', BUYER: 'Müştəri', SELLER: 'Satıcı', ADMIN: 'Admin' };

export default function AdminUsers() {
  const [role, setRole] = useState<Role>('COURIER');
  const { data, loading } = useRows<User>({ table: 'profiles', eq: { role }, order: { column: 'created_at', ascending: false }, limit: 500 });
  const [error, setError] = useState<Error | null>(null);
  const sorted = [...data].sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING'));
  const setStatus = async (u: WithId<User>, status: User['status']) => {
    setError(null);
    try {
      await setUserStatus(supabase, u.id, status);
    } catch (e) {
      setError(new Error(errorMessage(e)));
    }
  };

  return (
    <Screen title="İstifadəçilər">
      <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
        {(Object.keys(ROLE) as Role[]).map((r) => (
          <Chip key={r} label={ROLE[r]} active={role === r} onPress={() => setRole(r)} />
        ))}
      </Row>
      <ErrorText error={error} />
      {loading ? (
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
              </View>
              <Badge label={u.status === 'ACTIVE' ? 'Aktiv' : u.status === 'PENDING' ? 'Təsdiq gözləyir' : 'Bloklanıb'} tone={u.status === 'ACTIVE' ? 'success' : u.status === 'PENDING' ? 'warning' : 'danger'} />
            </Row>
            {u.role !== 'ADMIN' && (
              <Row gap={space.sm} style={{ marginTop: space.md, flexWrap: 'wrap' }}>
                <Button title="Zəng" icon="call" size="sm" variant="secondary" onPress={() => Linking.openURL(`tel:${u.phone}`)} />
                {u.status !== 'ACTIVE' && <Button title={u.status === 'PENDING' ? 'Təsdiqlə' : 'Blokdan çıxar'} size="sm" onPress={() => setStatus(u, 'ACTIVE')} />}
                {u.status !== 'BLOCKED' && <Button title="Blokla" size="sm" variant="danger" onPress={() => setStatus(u, 'BLOCKED')} />}
              </Row>
            )}
          </Card>
        ))
      )}
    </Screen>
  );
}
