import { router, useLocalSearchParams } from 'expo-router';
import { addDoc, collection, deleteDoc, doc, orderBy, query, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import { Button, Chip, ErrorText, Input, Row, Screen, aznInput, db, font, parseAzn, space, useDoc, useQueryDocs, type MenuCategory, type Product } from '@halalgo/shared';
import { ImageField } from '@/lib/ImageField';
import { useMyStore } from '@/lib/store';

/** Create or edit a product. */
export default function ProductEditor() {
  const { id, categoryId } = useLocalSearchParams<{ id?: string; categoryId?: string }>();
  const { store } = useMyStore();
  const sid = store?.id;
  const { data: cats } = useQueryDocs<MenuCategory>(sid ? query(collection(db, `stores/${sid}/categories`), orderBy('sort')) : null, `cats-${sid}`);
  const { data: existing } = useDoc<Product>(sid && id ? `stores/${sid}/products/${id}` : null);

  const [cat, setCat] = useState(categoryId ?? '');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setDescription(existing.description);
    setPrice(aznInput(existing.price));
    setImageUrl(existing.imageUrl);
    setCat(existing.categoryId);
  }, [existing]);

  const save = async () => {
    if (!sid) return;
    setLoading(true);
    setError(null);
    try {
      const body = { categoryId: cat, name: name.trim(), description: description.trim(), price: parseAzn(price), imageUrl };
      if (id) await updateDoc(doc(db, `stores/${sid}/products/${id}`), body);
      else await addDoc(collection(db, `stores/${sid}/products`), { ...body, isAvailable: true, sort: Date.now() % 1e9 });
      router.back();
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  };

  const remove = () =>
    Alert.alert('Məhsul silinsin?', '', [
      { text: 'Xeyr' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          await deleteDoc(doc(db, `stores/${sid}/products/${id}`));
          router.back();
        },
      },
    ]);

  return (
    <Screen back title={id ? 'Məhsulu redaktə et' : 'Yeni məhsul'} footer={<Button title="Yadda saxla" loading={loading} disabled={!name.trim() || !cat || !(parseAzn(price) > 0)} onPress={save} />}>
      {sid && <ImageField label="Şəkil" value={imageUrl} onChange={setImageUrl} storeId={sid} />}
      <Input label="Ad" value={name} onChangeText={setName} placeholder="Lülə kabab" />
      <Input label="Təsvir" value={description} onChangeText={setDescription} multiline placeholder="Tərkibi, porsiya ölçüsü…" />
      <Input label="Qiymət (₼)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="8,50" />
      <Text style={[font.small, { marginBottom: space.sm, fontWeight: '600' }]}>Kateqoriya</Text>
      <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
        {cats.map((c) => (
          <Chip key={c.id} label={c.name} active={cat === c.id} onPress={() => setCat(c.id)} />
        ))}
      </Row>
      <ErrorText error={error} />
      {id && <Button title="Məhsulu sil" variant="danger" size="md" onPress={remove} />}
    </Screen>
  );
}
