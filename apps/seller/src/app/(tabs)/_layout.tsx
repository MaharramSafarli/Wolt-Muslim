import { Redirect } from 'expo-router';
import { TabsLayout, useAuth } from '@halalgo/shared';
import { useSellerOrders } from '@/lib/store';

export default function SellerTabs() {
  const user = useAuth((s) => s.user);
  const { data } = useSellerOrders(true);
  if (!user) return <Redirect href="/login" />;
  if (user.role === 'ADMIN') return <Redirect href="/admin" />;
  if (user.role !== 'SELLER') return <Redirect href="/login" />;
  const newCount = data.filter((o) => o.status === 'PLACED').length;
  return (
    <TabsLayout
      tabs={[
        { name: 'index', title: 'Sifarişlər', icon: 'receipt-outline', iconActive: 'receipt', badge: newCount },
        { name: 'menu', title: 'Menyu', icon: 'fast-food-outline', iconActive: 'fast-food' },
        { name: 'store', title: 'Məkan', icon: 'storefront-outline', iconActive: 'storefront' },
        { name: 'profile', title: 'Profil', icon: 'person-outline', iconActive: 'person' },
      ]}
    />
  );
}
