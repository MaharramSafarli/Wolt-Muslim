import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartBar, useBuyerLocation } from '@/components/BuyerBits';
import { StoreImage } from '@/components/StoreImage';
import { Button, Chip, Empty, IconButton, Input, Loading, Row, Stepper } from '@/components/ui';
import { api } from '@/lib/api';
import { azn, hoursText } from '@/lib/format';
import type { Product, StoreDetail } from '@/lib/types';
import { useCart } from '@/store/cart';
import { colors, font, radius, space } from '@/theme';

export default function StorePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { coords } = useBuyerLocation();
  const { data: store, isLoading } = useQuery({
    queryKey: ['store', id, coords.lat, coords.lng],
    queryFn: () => api.get<StoreDetail>(`/stores/${id}?lat=${coords.lat}&lng=${coords.lng}`),
  });
  const favIds = useQuery({ queryKey: ['favorites', 'ids'], queryFn: () => api.get<string[]>('/favorites/ids') });
  const toggleFav = useMutation({
    mutationFn: () => api.post(`/favorites/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] }),
  });
  const [selected, setSelected] = useState<Product | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const sectionY = useRef<Record<string, number>>({});
  const cartItems = useCart((s) => s.items);

  if (isLoading) return <Loading />;
  if (!store) return <Empty title="Məkan tapılmadı" />;
  const isFav = favIds.data?.includes(store.id);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 120 }} stickyHeaderIndices={[2]}>
        {/* Cover */}
        <View>
          <StoreImage uri={store.coverUrl} seed={store.name} tag={store.tags[0]} style={{ width: '100%', height: 220 }} emojiSize={90} />
          <Row style={{ position: 'absolute', top: insets.top + space.sm, left: space.lg, right: space.lg, justifyContent: 'space-between' }}>
            <IconButton icon="arrow-back" bg="#fff" onPress={() => (router.canGoBack() ? router.back() : router.replace('/buyer'))} />
            <IconButton icon={isFav ? 'heart' : 'heart-outline'} color={isFav ? colors.danger : colors.text} bg="#fff" onPress={() => toggleFav.mutate()} />
          </Row>
        </View>

        {/* Info */}
        <View style={{ padding: space.lg }}>
          <Text style={font.h1}>{store.name}</Text>
          <Text style={[font.small, { marginTop: 4 }]}>{store.description}</Text>
          <Row gap={space.lg} style={{ marginTop: space.md, flexWrap: 'wrap' }}>
            {store.ratingCount > 0 && <Meta icon="happy-outline" text={`${store.rating.toFixed(1)} (${store.ratingCount})`} />}
            <Meta icon="time-outline" text={`${store.etaRange[0]}–${store.etaRange[1]} dəq`} />
            <Meta icon="bicycle-outline" text={azn(store.deliveryFee)} />
            <Meta icon="bag-outline" text={`Min. ${azn(store.minOrder)}`} />
          </Row>
          <Text style={[font.small, { marginTop: space.sm }]}>
            {store.isOpenNow ? '🟢 Açıqdır' : '🔴 Bağlıdır'} · {hoursText(store.opensAt, store.closesAt)} · {store.address}
          </Text>
          {!store.delivers && <Text style={{ color: colors.danger, marginTop: 6 }}>Seçilmiş ünvana çatdırılma yoxdur ({store.distanceKm} km)</Text>}
        </View>

        {/* Sticky category chips */}
        <View style={{ backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.sm }}>
            {store.categories.map((c) => (
              <Chip key={c.id} label={c.name} onPress={() => scrollRef.current?.scrollTo({ y: (sectionY.current[c.id] ?? 0) - 56, animated: true })} />
            ))}
          </ScrollView>
        </View>

        {/* Menu */}
        {store.categories.map((c) => (
          <View key={c.id} onLayout={(e) => (sectionY.current[c.id] = e.nativeEvent.layout.y)} style={{ paddingHorizontal: space.lg, paddingTop: space.xl }}>
            <Text style={[font.h2, { marginBottom: space.sm }]}>{c.name}</Text>
            {c.products.map((p) => {
              const inCart = cartItems.find((i) => i.productId === p.id)?.quantity;
              return (
                <Pressable
                  key={p.id}
                  disabled={!p.isAvailable}
                  onPress={() => setSelected(p)}
                  style={({ pressed }) => [{ flexDirection: 'row', paddingVertical: space.lg, borderBottomWidth: 1, borderBottomColor: colors.border, gap: space.md, opacity: p.isAvailable ? (pressed ? 0.7 : 1) : 0.4 }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[font.h3, { fontWeight: '600' }]}>
                      {inCart ? <Text style={{ color: colors.primary }}>{inCart}× </Text> : null}
                      {p.name}
                    </Text>
                    {p.description ? (
                      <Text style={[font.small, { marginTop: 2 }]} numberOfLines={2}>
                        {p.description}
                      </Text>
                    ) : null}
                    <Text style={{ color: colors.primary, fontWeight: '700', marginTop: 6 }}>{p.isAvailable ? azn(p.price) : 'Mövcud deyil'}</Text>
                  </View>
                  <StoreImage uri={p.imageUrl} seed={p.name} tag={store.tags[0]} style={{ width: 96, height: 72, borderRadius: radius.md }} emojiSize={30} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      <CartBar storeId={store.id} />
      {selected && <ProductSheet product={selected} store={store} onClose={() => setSelected(null)} />}
    </View>
  );
}

function Meta({ icon, text }: { icon: 'time-outline' | 'bicycle-outline' | 'bag-outline' | 'happy-outline'; text: string }) {
  return (
    <Row gap={4}>
      <Ionicons name={icon} size={16} color={colors.textSecondary} />
      <Text style={{ fontWeight: '600', color: colors.textSecondary }}>{text}</Text>
    </Row>
  );
}

function ProductSheet({ product, store, onClose }: { product: Product; store: StoreDetail; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const { add, clear } = useCart();

  const addToCart = () => {
    if (add(store, product, qty, note || undefined)) return onClose();
    const replace = () => {
      clear();
      add(store, product, qty, note || undefined);
      onClose();
    };
    const msg = 'Səbətinizdə başqa məkandan məhsullar var. Səbəti təmizləyib yenisini başlayaq?';
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) replace();
    } else {
      Alert.alert('Yeni səbət?', msg, [{ text: 'Xeyr', style: 'cancel' }, { text: 'Bəli', onPress: replace }]);
    }
  };

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: colors.overlay }} onPress={onClose} />
      <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, overflow: 'hidden', paddingBottom: insets.bottom + space.lg, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <StoreImage uri={product.imageUrl} seed={product.name} tag={store.tags[0]} style={{ width: '100%', height: 200 }} emojiSize={80} />
        <View style={{ padding: space.lg }}>
          <Text style={font.h2}>{product.name}</Text>
          {product.description ? <Text style={[font.body, { color: colors.textSecondary, marginTop: 4 }]}>{product.description}</Text> : null}
          <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 18, marginVertical: space.md }}>{azn(product.price)}</Text>
          <Input placeholder="Qeyd (məs. soğansız)" value={note} onChangeText={setNote} />
          <Row gap={space.md}>
            <Stepper value={qty} min={1} onChange={setQty} />
            <Button title={`Əlavə et · ${azn(product.price * qty)}`} style={{ flex: 1 }} onPress={addToCart} disabled={!store.isOpenNow} />
          </Row>
          {!store.isOpenNow && <Text style={[font.small, { marginTop: space.sm, color: colors.danger }]}>Məkan hazırda bağlıdır.</Text>}
        </View>
      </View>
    </Modal>
  );
}
