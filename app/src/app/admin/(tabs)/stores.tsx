import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { StoreImage } from '@/components/StoreImage';
import { Badge, Button, Card, Empty, Loading, Row, Toggle } from '@/components/ui';
import type { SellerStore } from '@/lib/types';
import { api } from '@/lib/api';
import { font, radius, space } from '@/theme';

type AdminStore = SellerStore & { owner: { name: string; phone: string }; _count: { orders: number; products: number } };

export default function AdminStores() {
  const qc = useQueryClient();
  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ['admin', 'stores'], queryFn: () => api.get<AdminStore[]>('/admin/stores') });
  const toggle = useMutation({
    mutationFn: (s: AdminStore) => api.patch(`/admin/stores/${s.id}`, { isActive: !s.isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'stores'] }),
  });
  return (
    <Screen title="Məkanlar" onRefresh={refetch} refreshing={isRefetching} right={<Button title="Satıcı" icon="add" size="sm" onPress={() => router.push({ pathname: '/admin/approve/[id]', params: { id: 'new' } })} />}>
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
        <Empty icon="storefront-outline" title="Məkan yoxdur" />
      ) : (
        data.map((s) => (
          <Card key={s.id} style={{ marginBottom: space.md }}>
            <Row gap={space.md}>
              <StoreImage uri={s.logoUrl ?? s.coverUrl} seed={s.name} tag={s.tags[0]} style={{ width: 52, height: 52, borderRadius: radius.md }} emojiSize={24} />
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{s.name}</Text>
                <Text style={font.small}>
                  {s.owner.name} · {s.owner.phone}
                </Text>
                <Text style={font.tiny}>
                  {s._count.products} məhsul · {s._count.orders} sifariş · ⭐ {s.rating.toFixed(1)}
                </Text>
                <Row gap={6} style={{ marginTop: 4 }}>
                  <Badge label={s.isOpen ? 'Açıq' : 'Bağlı'} tone={s.isOpen ? 'success' : 'neutral'} />
                  {!s.isActive && <Badge label="Gizlədilib" tone="danger" />}
                </Row>
              </View>
              <View style={{ alignItems: 'center' }}>
                <Toggle value={s.isActive} onChange={() => toggle.mutate(s)} />
                <Text style={font.tiny}>Aktiv</Text>
              </View>
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}
