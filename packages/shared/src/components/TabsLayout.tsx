import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { colors } from '../theme';
import type { IconName } from './ui';

/** Bottom tab bar shared by all apps. */
export function TabsLayout({ tabs }: { tabs: { name: string; title: string; icon: IconName; iconActive: IconName; badge?: number; hidden?: boolean }[] }) {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: { borderTopColor: colors.border },
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            href: t.hidden ? null : undefined,
            tabBarBadge: t.badge ? t.badge : undefined,
            tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? t.iconActive : t.icon} color={color as string} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
