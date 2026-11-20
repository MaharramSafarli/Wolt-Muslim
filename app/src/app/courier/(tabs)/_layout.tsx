import { TabsLayout } from '@/components/TabsLayout';

export default function CourierTabs() {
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
