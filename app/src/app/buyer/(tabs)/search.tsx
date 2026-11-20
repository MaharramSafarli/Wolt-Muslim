import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { FlatList, TextInput, View, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBuyerLocation } from '@/components/BuyerBits';
import { StoreCard } from '@/components/StoreCard';
import { Empty, Loading } from '@/components/ui';
import { api } from '@/lib/api';
import type { StoreCard as Store } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

export default function Search() {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const { coords } = useBuyerLocation();
  const { data, isFetching } = useQuery({
    queryKey: ['search', q, coords.lat, coords.lng],
    queryFn: () => api.get<Store[]>(`/stores?q=${encodeURIComponent(q)}&lat=${coords.lat}&lng=${coords.lng}`),
    enabled: q.length >= 2,
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <Text style={[font.h1, { paddingHorizontal: space.lg, paddingTop: space.md }]}>Axtarış</Text>
      <View style={{ margin: space.lg, height: 48, borderRadius: radius.pill, backgroundColor: colors.bgSoft, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, gap: space.sm }}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput autoFocus value={text} onChangeText={setText} placeholder="Kabab, pizza, market…" placeholderTextColor={colors.textMuted} style={{ flex: 1, fontSize: 16, color: colors.text, height: '100%' }} />
        {text ? <Ionicons name="close-circle" size={18} color={colors.textMuted} onPress={() => setText('')} /> : null}
      </View>
      {q.length < 2 ? (
        <Empty icon="search-outline" title="Nə yemək istəyirsiniz?" text="Məkan, yemək və ya məhsul adı yazın." />
      ) : isFetching && !data ? (
        <Loading />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <StoreCard store={item} />}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 40 }}
          ListEmptyComponent={<Empty icon="sad-outline" title="Nəticə tapılmadı" text={`"${q}" üzrə heç nə tapılmadı.`} />}
        />
      )}
    </View>
  );
}
