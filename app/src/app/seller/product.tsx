import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Alert } from 'react-native';
import { ImagePickerField } from '@/components/ImagePickerField';
import { Screen } from '@/components/Screen';
import { Button, Chip, ErrorText, Input, Row } from '@/components/ui';
import { api } from '@/lib/api';
import { aznInput, parseAzn } from '@/lib/format';
import type { MenuCategory } from '@/lib/types';
import { font, space } from '@/theme';
import { Text } from 'react-native';

/** Create or edit a product. */
export default function ProductEditor() {
  const { id, categoryId } = useLocalSearchParams<{ id?: string; categoryId?: string }>();
  const qc = useQueryClient();
  const { data: menu } = useQuery({ queryKey: ['seller', 'menu'], queryFn: () => api.get<MenuCategory[]>('/seller/menu') });
  const existing = menu?.flatMap((c) => c.products).find((p) => p.id === id);

  const [cat, setCat] = useState(categoryId ?? '');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setDescription(existing.description);
      setPrice(aznInput(existing.price));
      setImageUrl(existing.imageUrl);
      setCat(existing.categoryId);
    }
  }, [existing]);

  const save = async () => {
    setLoading(true);
    setError(null);
    try {
      const body = { categoryId: cat, name, description, price: parseAzn(price), imageUrl };
      if (id) await api.patch(`/seller/products/${id}`, body);
      else await api.post('/seller/products', body);
      qc.invalidateQueries({ queryKey: ['seller', 'menu'] });
      router.back();
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  const remove = () => {
    const go = async () => {
      await api.del(`/seller/products/${id}`);
      qc.invalidateQueries({ queryKey: ['seller', 'menu'] });
      router.back();
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Məhsul silinsin?')) go();
    } else Alert.alert('Məhsul silinsin?', '', [{ text: 'Xeyr' }, { text: 'Sil', style: 'destructive', onPress: go }]);
  };

  return (
    <Screen
      back
      title={id ? 'Məhsulu redaktə et' : 'Yeni məhsul'}
      footer={<Button title="Yadda saxla" loading={loading} disabled={!name || !cat || !(parseAzn(price) > 0)} onPress={save} />}
      contentStyle={{ maxWidth: 600, width: '100%', alignSelf: 'center' }}
    >
      <ImagePickerField label="Şəkil" value={imageUrl} onChange={setImageUrl} />
      <Input label="Ad" value={name} onChangeText={setName} placeholder="Lülə kabab" />
      <Input label="Təsvir" value={description} onChangeText={setDescription} multiline placeholder="Tərkibi, porsiya ölçüsü…" />
      <Input label="Qiymət (₼)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="8,50" />
      <Text style={[font.small, { marginBottom: space.sm, fontWeight: '600' }]}>Kateqoriya</Text>
      <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
        {menu?.map((c) => (
          <Chip key={c.id} label={c.name} active={cat === c.id} onPress={() => setCat(c.id)} />
        ))}
      </Row>
      <ErrorText error={error} />
      {id && <Button title="Məhsulu sil" variant="danger" size="md" onPress={remove} />}
    </Screen>
  );
}
