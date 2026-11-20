import { useQuery } from '@tanstack/react-query';
import { TabsLayout } from '@/components/TabsLayout';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';

export default function SellerTabs() {
  const { data } = useQuery({ queryKey: ['seller', 'orders', 'active'], queryFn: () => api.get<Order[]>('/seller/orders?active=1') });
  const newCount = data?.filter((o) => o.status === 'PLACED').length;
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
