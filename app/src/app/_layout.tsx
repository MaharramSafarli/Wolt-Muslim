import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NotificationBanner } from '@/components/NotificationBanner';
import { Loading } from '@/components/ui';
import { useRealtime } from '@/hooks/useRealtime';
import { useAuth } from '@/store/auth';
import { colors } from '@/theme';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: 1 } },
});

function Root() {
  const { ready, bootstrap } = useAuth();
  useEffect(() => {
    bootstrap();
  }, [bootstrap]);
  useRealtime();

  if (!ready) return <Loading />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      <NotificationBanner />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Root />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
