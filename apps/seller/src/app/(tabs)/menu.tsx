import { router } from 'expo-router';
import { addDoc, collection, deleteDoc, doc, orderBy, query, updateDoc } from 'firebase/firestore';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  Button, Card, Empty, ErrorText, IconButton, Input, Loading, Row, Screen, StoreImage, Toggle, azn, colors, db, font, radius, space, useQueryDocs,
  type MenuCategory, type Product,
} from '@halalgo/shared';
import { useMyStore } from '@/lib/store';

export default function SellerMenu() {
  const { store, loading } = useMyStore();
  const sid = store?.id;
  const { data: cats } = useQueryDocs<MenuCategory>(sid ? query(collection(db, `stores/${sid}/categories`), orderBy('sort')) : null, `cats-${sid}`);
  const { data: products } = useQueryDocs<Product>(sid ? query(collection(db, `stores/${sid}/products`), orderBy('sort')) : null, `prods-${sid}`);
  const [newCat, setNewCat] = useState('');
  const [error, setError] = useState<Error | null>(null);

  if (loading) return <Loading />;
  if (!store) return <Empty title="Məkan tapılmadı" />;

  const addCat = async () => {
    try {
      await addDoc(collection(db, `stores/${store.id}/categories`), { name: newCat.trim(), sort: cats.length });
      setNewCat('');
    } catch (e) {
      setError(e as Error);
    }
  };

  return (
    <Screen title="Menyu">
      <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Input placeholder="Yeni kateqoriya (məs. İçkilər)" value={newCat} onChangeText={setNewCat} />
        </View>
        <Button title="Əlavə et" variant="secondary" disabled={!newCat.trim()} onPress={addCat} />
      </Row>
      <ErrorText error={error} />

      {!cats.length ? (
        <Empty icon="fast-food-outline" title="Menyu boşdur" text="Əvvəlcə kateqoriya, sonra məhsul əlavə edin." />
      ) : (
        cats.map((c) => {
          const items = products.filter((p) => p.categoryId === c.id);
          return (
            <View key={c.id} style={{ marginBottom: space.xl }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
                <Text style={[font.h2, { flex: 1 }]}>{c.name}</Text>
                <Row gap={space.sm}>
                  <Button title="Məhsul" icon="add" size="sm" variant="secondary" onPress={() => router.push({ pathname: '/product', params: { categoryId: c.id } })} />
                  {items.length === 0 && <IconButton icon="trash-outline" size={36} color={colors.danger} onPress={() => deleteDoc(doc(db, `stores/${store.id}/categories/${c.id}`))} />}
                </Row>
              </Row>
              {items.map((p) => (
                <Card key={p.id} style={{ marginBottom: space.sm, padding: space.md }}>
                  <Row gap={space.md}>
                    <Pressable onPress={() => router.push({ pathname: '/product', params: { id: p.id } })} style={{ flexDirection: 'row', flex: 1, gap: space.md, alignItems: 'center' }}>
                      <StoreImage uri={p.imageUrl} seed={p.name} style={{ width: 56, height: 56, borderRadius: radius.md }} emojiSize={24} />
                      <View style={{ flex: 1 }}>
                        <Text style={[font.body, { fontWeight: '600' }]}>{p.name}</Text>
                        <Text style={{ color: colors.primary, fontWeight: '700' }}>{azn(p.price)}</Text>
                      </View>
                    </Pressable>
                    <View style={{ alignItems: 'center' }}>
                      <Toggle value={p.isAvailable} onChange={(v) => updateDoc(doc(db, `stores/${store.id}/products/${p.id}`), { isAvailable: v })} />
                      <Text style={font.tiny}>{p.isAvailable ? 'Satışda' : 'Bitib'}</Text>
                    </View>
                  </Row>
                </Card>
              ))}
            </View>
          );
        })
      )}
    </Screen>
  );
}
