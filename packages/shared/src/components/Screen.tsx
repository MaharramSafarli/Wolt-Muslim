import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, space } from '../theme';

/** Standard page: safe area, optional title/back button, scrollable content, sticky footer. */
export function Screen({
  title,
  back,
  right,
  children,
  footer,
  scroll = true,
  onRefresh,
  refreshing = false,
  contentStyle,
  bg = colors.bg,
}: {
  title?: string;
  back?: boolean;
  right?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  bg?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top }}>
      {(title || back || right) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.md }}>
          {back && (
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/' as never))}
              hitSlop={10}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgSoft, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>
          )}
          <Text style={[back ? font.h3 : font.h1, { flex: 1 }]} numberOfLines={1}>
            {title}
          </Text>
          {right}
        </View>
      )}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ padding: space.lg, paddingBottom: space.xxl }, contentStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer && (
        <View style={{ padding: space.lg, paddingBottom: Math.max(insets.bottom, space.lg), borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg }}>
          {footer}
        </View>
      )}
    </View>
  );
}
