import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useAuth } from '@/store/auth';
import { colors, font, space } from '@/theme';
import { Screen } from './Screen';
import { Card, ListItem } from './ui';

/** Simple profile page used by courier, seller and admin. */
export function ProfileScreen({ subtitle, children }: { subtitle?: string; children?: ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <Screen title="Profil">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, marginBottom: space.xl }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 26, fontWeight: '800', color: colors.primary }}>{user?.name[0]}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={font.h2}>{user?.name}</Text>
          <Text style={font.small}>
            {user?.phone}
            {subtitle ? ` · ${subtitle}` : ''}
          </Text>
        </View>
      </View>
      {children}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <ListItem icon="notifications-outline" title="Bildirişlər" onPress={() => router.push('/notifications')} />
        <ListItem
          icon="log-out-outline"
          title="Çıxış"
          danger
          onPress={async () => {
            await logout();
            router.replace('/login');
          }}
        />
      </Card>
    </Screen>
  );
}
