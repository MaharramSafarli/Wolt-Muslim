import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBanner } from '@/hooks/useRealtime';
import { colors, radius, shadow, space } from '@/theme';

/** Toast at the top of the screen for live notifications. Tapping opens the related order. */
export function NotificationBanner() {
  const { current, hide } = useBanner();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!current) return;
    const t = setTimeout(hide, 5000);
    return () => clearTimeout(t);
  }, [current, hide]);

  if (!current) return null;
  return (
    <View style={{ position: 'absolute', top: insets.top + 8, left: space.md, right: space.md, zIndex: 100 }} pointerEvents="box-none">
      <Pressable
        onPress={() => {
          hide();
          if (current.orderId) router.push({ pathname: '/order/[id]', params: { id: current.orderId } });
        }}
        style={[{ backgroundColor: colors.text, borderRadius: radius.lg, padding: space.lg, flexDirection: 'row', gap: space.md, alignItems: 'center' }, shadow]}
      >
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="notifications" size={18} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{current.title}</Text>
          <Text style={{ color: '#C9CACE', fontSize: 13, marginTop: 2 }} numberOfLines={2}>
            {current.body}
          </Text>
        </View>
        <Pressable onPress={hide} hitSlop={10}>
          <Ionicons name="close" size={20} color="#C9CACE" />
        </Pressable>
      </Pressable>
    </View>
  );
}
