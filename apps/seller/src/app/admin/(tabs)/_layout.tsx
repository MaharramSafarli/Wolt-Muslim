import { TabsLayout, useRows } from '@halalgo/shared';

export default function AdminTabs() {
  const apps = useRows({ table: 'partner_applications', select: 'id', eq: { status: 'NEW' } });
  const pending = useRows({ table: 'profiles', select: 'id', eq: { status: 'PENDING' } });
  return (
    <TabsLayout
      tabs={[
        { name: 'index', title: 'Panel', icon: 'grid-outline', iconActive: 'grid' },
        { name: 'applications', title: 'Müraciətlər', icon: 'mail-outline', iconActive: 'mail', badge: apps.data.length },
        { name: 'stores', title: 'Məkanlar', icon: 'storefront-outline', iconActive: 'storefront' },
        { name: 'users', title: 'İstifadəçilər', icon: 'people-outline', iconActive: 'people', badge: pending.data.length },
        { name: 'more', title: 'Daha çox', icon: 'ellipsis-horizontal-circle-outline', iconActive: 'ellipsis-horizontal-circle' },
      ]}
    />
  );
}
