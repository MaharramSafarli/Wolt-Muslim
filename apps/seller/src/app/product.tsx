import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import { Button, Chip, ErrorText, Input, Row, Screen, attempt, aznInput, deleteRows, errorMessage, font, insertRow, parseAzn, space, supabase, updateRow, useRow, useRows, type MenuCategory, type Product } from '@halalgo/shared';
import { ImageField } from '@/lib/ImageField';
import { useMyStore } from '@/lib/store';

/** Create or edit a product. */
export default function ProductEditor() {
  const { id, categoryId } = useLocalSearchParams<{ id?: string; categoryId?: string }>();
  const { store } = useMyStore();
  const sid = store?.id;
  const { data: cats } = useRows<MenuCategory>(sid ? { table: 'menu_categories', eq: { store_id: sid }, order: { column: 'sort' } } : null);
  const { data: existing } = useRow<Product>('products', sid ? id : null);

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
      if (id) await updateRow(supabase, 'products', id, body);
      else await insertRow(supabase, 'products', { ...body, storeId: sid, isAvailable: true, sort: Math.floor(Date.now() / 1000) % 1e9 });
      router.back();
    } catch (e) {
      setError(new Error(errorMessage(e)));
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
          await attempt(deleteRows(supabase, 'products', { id: id! }).then(() => router.back()));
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
