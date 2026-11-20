import { useQuery } from '@tanstack/react-query';
import { TabsLayout } from '@/components/TabsLayout';
import { api } from '@/lib/api';

export default function AdminTabs() {
  const { data } = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api.get<{ newApplications: number; pendingCouriers: number }>('/admin/stats') });
  return (
    <TabsLayout
      tabs={[
        { name: 'index', title: 'Panel', icon: 'grid-outline', iconActive: 'grid' },
        { name: 'applications', title: 'Müraciətlər', icon: 'mail-outline', iconActive: 'mail', badge: data?.newApplications },
        { name: 'stores', title: 'Məkanlar', icon: 'storefront-outline', iconActive: 'storefront' },
        { name: 'users', title: 'İstifadəçilər', icon: 'people-outline', iconActive: 'people', badge: data?.pendingCouriers },
        { name: 'more', title: 'Daha çox', icon: 'ellipsis-horizontal-circle-outline', iconActive: 'ellipsis-horizontal-circle' },
      ]}
    />
  );
}
