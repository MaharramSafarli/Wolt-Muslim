import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Badge, Button, Card, Empty, Loading, Row, Screen, StoreImage, Toggle, attempt, font, radius, space, supabase, updateRow, useRows, type Store } from '@halalgo/shared';

export default function AdminStores() {
  const { data, loading } = useRows<Store>({ table: 'stores', order: { column: 'created_at', ascending: false } });
  return (
    <Screen title="Məkanlar" right={<Button title="Satıcı" icon="add" size="sm" onPress={() => router.push({ pathname: '/admin/approve/[id]', params: { id: 'new' } })} />}>
      {loading ? (
        <Loading />
      ) : !data.length ? (
        <Empty icon="storefront-outline" title="Məkan yoxdur" />
      ) : (
        data.map((s) => (
          <Card key={s.id} style={{ marginBottom: space.md }}>
            <Row gap={space.md}>
              <StoreImage uri={s.logoUrl ?? s.coverUrl} seed={s.name} tag={s.tags[0]} style={{ width: 52, height: 52, borderRadius: radius.md }} emojiSize={24} />
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{s.name}</Text>
                <Text style={font.small}>{s.phone} · {s.address}</Text>
                <Text style={font.tiny}>⭐ {s.rating.toFixed(1)} ({s.ratingCount})</Text>
                <Row gap={6} style={{ marginTop: 4 }}>
                  <Badge label={s.isOpen ? 'Açıq' : 'Bağlı'} tone={s.isOpen ? 'success' : 'neutral'} />
                  {!s.isActive && <Badge label="Gizlədilib" tone="danger" />}
                </Row>
              </View>
              <View style={{ alignItems: 'center' }}>
                <Toggle value={s.isActive} onChange={(v) => attempt(updateRow(supabase, 'stores', s.id, { isActive: v }))} />
                <Text style={font.tiny}>Aktiv</Text>
              </View>
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}
