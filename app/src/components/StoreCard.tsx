import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { azn, hoursText } from '@/lib/format';
import type { StoreCard as Store } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';
import { StoreImage } from './StoreImage';

export function StoreCard({ store, width }: { store: Store; width?: number }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/buyer/store/[id]', params: { id: store.id } })}
      style={({ pressed }) => [{ width, marginBottom: space.xl, opacity: pressed ? 0.85 : 1 }]}
    >
      <View>
        <StoreImage uri={store.coverUrl} seed={store.name} tag={store.tags[0]} style={styles.cover} emojiSize={56} />
        {!store.isOpenNow && (
          <View style={styles.closed}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Bağlıdır · {hoursText(store.opensAt, store.closesAt)}</Text>
          </View>
        )}
        <View style={styles.eta}>
          <Text style={{ fontWeight: '800', fontSize: 13, color: colors.text }}>
            {store.etaRange[0]}–{store.etaRange[1]}
          </Text>
          <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: -2 }}>dəq</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.sm }}>
        <Text style={[font.h3, { flex: 1 }]} numberOfLines={1}>
          {store.name}
        </Text>
      </View>
      <Text style={font.small} numberOfLines={1}>
        {store.description}
      </Text>
      <View style={styles.meta}>
        <Ionicons name="bicycle" size={14} color={colors.primary} />
        <Text style={[styles.metaText, { color: colors.primary }]}>{azn(store.deliveryFee)}</Text>
        <Text style={styles.dotSep}>·</Text>
        {store.ratingCount > 0 && (
          <>
            <Ionicons name="happy-outline" size={14} color={colors.textSecondary} />
            <Text style={styles.metaText}>{store.rating.toFixed(1)}</Text>
            <Text style={styles.dotSep}>·</Text>
          </>
        )}
        <Text style={styles.metaText}>{store.distanceKm} km</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%', aspectRatio: 16 / 8, borderRadius: radius.lg },
  closed: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  eta: { position: 'absolute', right: 10, bottom: 10, backgroundColor: '#fff', borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 4, alignItems: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  metaText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  dotSep: { color: colors.textMuted, marginHorizontal: 2 },
});
