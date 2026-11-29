import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Empty, Loading, colors, font, radius, space, supabase } from '@halalgo/shared';
import { useStores } from '@/components/data';
import { StoreCard } from '@/components/StoreCard';

const norm = (s: string) => s.toLocaleLowerCase('az');

/** Searches store names, descriptions, tags and menu item names. */
export default function Search() {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const q = norm(text.trim());
  const { stores, loading } = useStores();
  const [productStores, setProductStores] = useState<Set<string>>(new Set());

  // Menu items are loaded per store when searching (fine for a city-sized catalogue).
  useEffect(() => {
    if (q.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      // case-insensitive match on the server; Azerbaijani letters are checked again here
      const { data } = await supabase.from('products').select('store_id,name').eq('is_available', true).ilike('name', `%${text.trim().replace(/[%_,()]/g, ' ')}%`).limit(500);
      const ids = new Set<string>();
      (data ?? []).forEach((p: { store_id: string; name: string }) => {
        if (norm(p.name).includes(q)) ids.add(p.store_id);
      });
      if (!cancelled) setProductStores(ids);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q]);

  const results =
    q.length < 2
      ? []
      : stores.filter((s) => norm(s.name).includes(q) || norm(s.description).includes(q) || s.tags.some((t) => norm(t).includes(q)) || productStores.has(s.id));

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
      ) : loading ? (
        <Loading />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <StoreCard store={item} />}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 40 }}
          ListEmptyComponent={<Empty icon="sad-outline" title="Nəticə tapılmadı" text={`"${text}" üzrə heç nə tapılmadı.`} />}
        />
      )}
    </View>
  );
}
