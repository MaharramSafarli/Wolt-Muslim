import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { isBackendConfigured } from '../config';
import { useNotificationFeed } from '../notifications';
import { colors } from '../theme';
import { NotificationBanner } from './NotificationBanner';
import { Empty, Loading } from './ui';

function Inner({ children }: { children?: ReactNode }) {
  const ready = useAuth((s) => s.ready);
  useNotificationFeed();
  if (!ready) return <Loading />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      {children}
      <NotificationBanner />
    </View>
  );
}

/** Root layout for every app: safe area, auth bootstrap, live notifications. */
export function AppShell({ children }: { children?: ReactNode }) {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {isBackendConfigured ? (
        <Inner>{children}</Inner>
      ) : (
        <Empty icon="construct-outline" title="Tətbiq konfiqurasiya edilməyib" text="Supabase parametrləri (SUPABASE_URL, SUPABASE_ANON_KEY) bu quruluşa əlavə edilməyib (README-yə baxın)." />
      )}
    </SafeAreaProvider>
  );
}
