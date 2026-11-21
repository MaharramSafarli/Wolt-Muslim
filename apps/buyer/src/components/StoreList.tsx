import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, Empty, Loading, colors, font, space, tagEmoji } from '@halalgo/shared';
import { ActiveOrderBar, CartBar } from './Bars';
import { useStores } from './data';
import { StoreCard } from './StoreCard';

/** Restaurants / Stores tab: tag filter + full list. */
export function StoreList({ type, title }: { type: 'RESTAURANT' | 'STORE'; title: string }) {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tag?: string }>();
  const [tag, setTag] = useState<string | undefined>(params.tag);
  useEffect(() => setTag(params.tag), [params.tag]);
  const { stores, loading } = useStores();
  const ofType = stores.filter((s) => s.type === type && s.delivers);
  const tags = [...new Set(ofType.flatMap((s) => s.tags))];
  const list = ofType.filter((s) => !tag || s.tags.includes(tag));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <Text style={[font.h1, { paddingHorizontal: space.lg, paddingVertical: space.md }]}>{title}</Text>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.sm, paddingBottom: space.md }}>
          <Chip label="Hamısı" active={!tag} onPress={() => setTag(undefined)} />
          {tags.map((t) => (
            <Chip key={t} label={t} icon={tagEmoji(t)} active={tag === t} onPress={() => setTag(t)} />
          ))}
        </ScrollView>
      </View>
      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <StoreCard store={item} />}
          contentContainerStyle={{ padding: space.lg, paddingBottom: 120 }}
          ListEmptyComponent={<Empty icon="storefront-outline" title="Heç nə tapılmadı" />}
        />
      )}
      <ActiveOrderBar />
      <CartBar />
    </View>
  );
}
