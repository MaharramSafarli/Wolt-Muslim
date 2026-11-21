import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BRAND, Empty, Loading, NotificationBell, Row, colors, font, radius, space, tagEmoji, type StoreCardData } from '@halalgo/shared';
import { ActiveOrderBar, AddressBar, CartBar } from '@/components/Bars';
import { useStores } from '@/components/data';
import { StoreCard } from '@/components/StoreCard';

export default function Discovery() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { stores, loading } = useStores();
  const near = stores.filter((s) => s.delivers);
  const restaurants = near.filter((s) => s.type === 'RESTAURANT');
  const shops = near.filter((s) => s.type === 'STORE');
  const tagCounts = new Map<string, number>();
  near.flatMap((s) => s.tags).forEach((t) => tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1));
  const tags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  const cardW = Math.min(300, width * 0.75);

  const carousel = (title: string, list: StoreCardData[], seeAll: () => void) =>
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
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <Pressable onPress={() => router.push('/search')} style={{ marginHorizontal: space.lg, height: 48, borderRadius: radius.pill, backgroundColor: colors.bgSoft, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, gap: space.sm }}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <Text style={{ color: colors.textMuted, fontSize: 15 }}>Restoran, mağaza və ya yemək axtar</Text>
        </Pressable>

        <View style={{ margin: space.lg, borderRadius: radius.lg, backgroundColor: colors.primary, padding: space.xl, overflow: 'hidden' }}>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', paddingRight: 90 }}>İlk sifarişə 20% endirim</Text>
          <Text style={{ color: 'rgba(255,255,255,0.9)', marginTop: 4 }}>
            Promo kod: <Text style={{ fontWeight: '900' }}>XOSGELDIN</Text>
          </Text>
          <Text style={{ position: 'absolute', right: 12, bottom: -8, fontSize: 72 }}>🎁</Text>
        </View>

        {tags.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.md, marginBottom: space.xl }}>
            {tags.map((t) => (
              <Pressable key={t} onPress={() => router.push({ pathname: '/restaurants', params: { tag: t } })} style={{ alignItems: 'center', width: 76 }}>
                <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.bgSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 30 }}>{tagEmoji(t)}</Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '600', marginTop: 6, textAlign: 'center', color: colors.text }} numberOfLines={2}>
                  {t}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {loading ? (
          <Loading />
        ) : !near.length ? (
          <Empty icon="location-outline" title="Yaxınlıqda məkan yoxdur" text={`Bu ünvana hələ ${BRAND} çatdırmır. Başqa ünvan seçin.`} />
        ) : (
          <>
            {carousel('Yaxınlıqdakı restoranlar', restaurants, () => router.push('/restaurants'))}
            {carousel('Mağazalar', shops, () => router.push('/stores'))}
            <View style={{ paddingHorizontal: space.lg }}>
              <Text style={[font.h2, { marginBottom: space.md }]}>Bütün məkanlar</Text>
              {near.map((s) => (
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
