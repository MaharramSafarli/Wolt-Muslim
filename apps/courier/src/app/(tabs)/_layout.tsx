import { Redirect } from 'expo-router';
import { TabsLayout, useAuth } from '@halalgo/shared';

export default function CourierTabs() {
  const user = useAuth((s) => s.user);
  if (!user || user.role !== 'COURIER') return <Redirect href="/login" />;
  return (
    <TabsLayout
      tabs={[
        { name: 'index', title: 'Çatdırılma', icon: 'bicycle-outline', iconActive: 'bicycle' },
        { name: 'history', title: 'Qazanc', icon: 'wallet-outline', iconActive: 'wallet' },
        { name: 'profile', title: 'Profil', icon: 'person-outline', iconActive: 'person' },
      ]}
    />
  );
}
