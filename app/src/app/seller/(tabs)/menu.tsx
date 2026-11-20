import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { StoreImage } from '@/components/StoreImage';
import { Button, Card, Empty, ErrorText, IconButton, Input, Loading, Row, Toggle } from '@/components/ui';
import { api } from '@/lib/api';
import { azn } from '@/lib/format';
import type { MenuCategory, Product } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

export default function SellerMenu() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['seller', 'menu'], queryFn: () => api.get<MenuCategory[]>('/seller/menu') });
  const [newCat, setNewCat] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['seller', 'menu'] });
  const addCat = useMutation({ mutationFn: () => api.post('/seller/categories', { name: newCat }), onSuccess: () => (setNewCat(''), refresh()) });
  const delCat = useMutation({ mutationFn: (id: string) => api.del(`/seller/categories/${id}`), onSuccess: refresh });
  const toggle = useMutation({ mutationFn: (p: Product) => api.patch(`/seller/products/${p.id}`, { isAvailable: !p.isAvailable }), onSuccess: refresh });

  if (isLoading) return <Loading />;
  return (
    <Screen title="Menyu">
      <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Input placeholder="Yeni kateqoriya (məs. İçkilər)" value={newCat} onChangeText={setNewCat} />
        </View>
        <Button title="Əlavə et" variant="secondary" disabled={!newCat.trim()} loading={addCat.isPending} onPress={() => addCat.mutate()} />
      </Row>
      <ErrorText error={addCat.error} />

      {!data?.length ? (
        <Empty icon="fast-food-outline" title="Menyu boşdur" text="Əvvəlcə kateqoriya, sonra məhsul əlavə edin." />
      ) : (
        data.map((c) => (
          <View key={c.id} style={{ marginBottom: space.xl }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
              <Text style={font.h2}>{c.name}</Text>
              <Row gap={space.sm}>
                <Button title="Məhsul" icon="add" size="sm" variant="secondary" onPress={() => router.push({ pathname: '/seller/product', params: { categoryId: c.id } })} />
                {c.products.length === 0 && <IconButton icon="trash-outline" size={36} color={colors.danger} onPress={() => delCat.mutate(c.id)} />}
              </Row>
            </Row>
            {c.products.map((p) => (
              <Card key={p.id} style={{ marginBottom: space.sm, padding: space.md }}>
                <Row gap={space.md}>
                  <Pressable onPress={() => router.push({ pathname: '/seller/product', params: { id: p.id, categoryId: c.id } })} style={{ flexDirection: 'row', flex: 1, gap: space.md, alignItems: 'center' }}>
                    <StoreImage uri={p.imageUrl} seed={p.name} style={{ width: 56, height: 56, borderRadius: radius.md }} emojiSize={24} />
                    <View style={{ flex: 1 }}>
                      <Text style={[font.body, { fontWeight: '600' }]}>{p.name}</Text>
                      <Text style={{ color: colors.primary, fontWeight: '700' }}>{azn(p.price)}</Text>
                    </View>
                  </Pressable>
                  <View style={{ alignItems: 'center' }}>
                    <Toggle value={p.isAvailable} onChange={() => toggle.mutate(p)} />
                    <Text style={font.tiny}>{p.isAvailable ? 'Satışda' : 'Bitib'}</Text>
                  </View>
                </Row>
              </Card>
            ))}
          </View>
        ))
      )}
    </Screen>
  );
}
