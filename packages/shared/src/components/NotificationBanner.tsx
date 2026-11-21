import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNotifications } from '../notifications';
import { colors, radius, shadow, space } from '../theme';
import { IconButton } from './ui';

/** Toast at the top for live notifications; tapping opens the related order. */
export function NotificationBanner() {
  const { banner, hide } = useNotifications();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(hide, 5000);
    return () => clearTimeout(t);
  }, [banner, hide]);
  if (!banner) return null;
  return (
    <View style={{ position: 'absolute', top: insets.top + 8, left: space.md, right: space.md, zIndex: 100 }} pointerEvents="box-none">
      <Pressable
        onPress={() => {
          hide();
          if (banner.orderId) router.push({ pathname: '/order/[id]', params: { id: banner.orderId } } as never);
        }}
        style={[{ backgroundColor: colors.text, borderRadius: radius.lg, padding: space.lg, flexDirection: 'row', gap: space.md, alignItems: 'center' }, shadow]}
      >
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="notifications" size={18} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{banner.title}</Text>
          <Text style={{ color: '#C9CACE', fontSize: 13, marginTop: 2 }} numberOfLines={2}>
            {banner.body}
          </Text>
        </View>
        <Pressable onPress={hide} hitSlop={10}>
          <Ionicons name="close" size={20} color="#C9CACE" />
        </Pressable>
      </Pressable>
    </View>
  );
}

export function NotificationBell() {
  const unread = useNotifications((s) => s.unread);
  return <IconButton icon="notifications-outline" onPress={() => router.push('/notifications' as never)} badge={unread} />;
}
