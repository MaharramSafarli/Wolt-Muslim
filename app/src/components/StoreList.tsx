import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import type { StoreCard as Store } from '@/lib/types';
import { colors, font, space } from '@/theme';
import { ActiveOrderBar, CartBar, useBuyerLocation } from './BuyerBits';
import { StoreCard } from './StoreCard';
import { Chip, Empty, Loading } from './ui';
import { Text } from 'react-native';
import { tagEmoji } from '@/lib/format';

/** Restaurants / Stores tab: tag filter + full list. */
export function StoreList({ type, title }: { type: 'RESTAURANT' | 'STORE'; title: string }) {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tag?: string }>();
  const [tag, setTag] = useState<string | undefined>(params.tag);
  useEffect(() => setTag(params.tag), [params.tag]);
  const { coords } = useBuyerLocation();
  const q = `lat=${coords.lat}&lng=${coords.lng}&type=${type}`;
  const { data, isLoading, refetch, isRefetching } = useQuery({ queryKey: ['stores', q], queryFn: () => api.get<Store[]>(`/stores?${q}`) });
  const tags = [...new Set((data ?? []).flatMap((s) => s.tags))];
  const list = (data ?? []).filter((s) => !tag || s.tags.includes(tag));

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
      {isLoading ? (
        <Loading />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <StoreCard store={item} />}
          contentContainerStyle={{ padding: space.lg, paddingBottom: 120 }}
          onRefresh={refetch}
          refreshing={isRefetching}
          ListEmptyComponent={<Empty icon="storefront-outline" title="Heç nə tapılmadı" />}
        />
      )}
      <ActiveOrderBar />
      <CartBar />
    </View>
  );
}
