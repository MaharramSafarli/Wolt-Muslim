import { collection, query, where } from 'firebase/firestore';
import { TabsLayout, db, useQueryDocs } from '@halalgo/shared';

export default function AdminTabs() {
  const apps = useQueryDocs(query(collection(db, 'partnerApplications'), where('status', '==', 'NEW')), 'apps-new');
  const pending = useQueryDocs(query(collection(db, 'users'), where('status', '==', 'PENDING')), 'users-pending');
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
