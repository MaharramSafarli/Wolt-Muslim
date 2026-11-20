import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActiveOrderBar, AddressBar, CartBar, useBuyerLocation } from '@/components/BuyerBits';
import { NotificationBell } from '@/components/NotificationBell';
import { StoreCard } from '@/components/StoreCard';
import { Empty, Loading, Row } from '@/components/ui';
import { APP_NAME } from '@/config';
import { api } from '@/lib/api';
import { tagEmoji } from '@/lib/format';
import type { StoreCard as Store } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';
import { Ionicons } from '@expo/vector-icons';

export default function Discovery() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { coords } = useBuyerLocation();
  const q = `lat=${coords.lat}&lng=${coords.lng}`;
  const stores = useQuery({ queryKey: ['stores', q], queryFn: () => api.get<Store[]>(`/stores?${q}`) });
  const tags = useQuery({ queryKey: ['tags'], queryFn: () => api.get<{ tag: string; count: number }[]>('/tags') });

  const restaurants = stores.data?.filter((s) => s.type === 'RESTAURANT') ?? [];
  const shops = stores.data?.filter((s) => s.type === 'STORE') ?? [];
  const cardW = Math.min(300, width * 0.75);

  const carousel = (title: string, list: Store[], seeAll: () => void) =>
    list.length ? (
      <View style={{ marginBottom: space.md }}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.lg, marginBottom: space.md }}>
          <Text style={font.h2}>{title}</Text>
          <Text onPress={seeAll} style={{ color: colors.primary, fontWeight: '700' }}>
            Hamısı
          </Text>
        </Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.lg }}>
          {list.slice(0, 8).map((s) => (
            <StoreCard key={s.id} store={s} width={cardW} />
          ))}
        </ScrollView>
      </View>
    ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <Row gap={space.md} style={{ paddingHorizontal: space.lg, paddingVertical: space.md }}>
        <AddressBar />
        <NotificationBell />
      </Row>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={stores.isRefetching} onRefresh={() => void stores.refetch()} tintColor={colors.primary} />}
      >
        <Pressable onPress={() => router.push('/buyer/search')} style={{ marginHorizontal: space.lg, height: 48, borderRadius: radius.pill, backgroundColor: colors.bgSoft, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, gap: space.sm }}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <Text style={{ color: colors.textMuted, fontSize: 15 }}>Restoran, mağaza və ya yemək axtar</Text>
        </Pressable>

        {/* Promo banner */}
        <View style={{ margin: space.lg, borderRadius: radius.lg, backgroundColor: colors.primary, padding: space.xl, overflow: 'hidden' }}>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', paddingRight: 90 }}>İlk sifarişə 20% endirim</Text>
          <Text style={{ color: 'rgba(255,255,255,0.9)', marginTop: 4 }}>
            Promo kod: <Text style={{ fontWeight: '900' }}>XOSGELDIN</Text>
          </Text>
          <Text style={{ position: 'absolute', right: 12, bottom: -8, fontSize: 72, opacity: 0.9 }}>🎁</Text>
        </View>

        {/* Category chips */}
        {tags.data?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.md, marginBottom: space.xl }}>
            {tags.data.map((t) => (
              <Pressable key={t.tag} onPress={() => router.push({ pathname: '/buyer/restaurants', params: { tag: t.tag } })} style={{ alignItems: 'center', width: 76 }}>
                <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.bgSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 30 }}>{tagEmoji(t.tag)}</Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '600', marginTop: 6, textAlign: 'center', color: colors.text }} numberOfLines={2}>
                  {t.tag}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {stores.isLoading ? (
          <Loading />
        ) : !stores.data?.length ? (
          <Empty icon="location-outline" title="Yaxınlıqda məkan yoxdur" text={`Bu ünvana hələ ${APP_NAME} çatdırmır. Başqa ünvan seçin.`} />
        ) : (
          <>
            {carousel('Yaxınlıqdakı restoranlar', restaurants, () => router.push('/buyer/restaurants'))}
            {carousel('Mağazalar', shops, () => router.push('/buyer/stores'))}
            <View style={{ paddingHorizontal: space.lg }}>
              <Text style={[font.h2, { marginBottom: space.md }]}>Bütün məkanlar</Text>
              {stores.data.map((s) => (
                <StoreCard key={s.id} store={s} />
              ))}
            </View>
          </>
        )}
      </ScrollView>
      <ActiveOrderBar />
      <CartBar />
    </View>
  );
}
