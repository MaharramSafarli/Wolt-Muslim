import { TabsLayout } from '@/components/TabsLayout';

export default function BuyerTabs() {
  return (
    <TabsLayout
      tabs={[
        { name: 'index', title: 'Kəşf et', icon: 'compass-outline', iconActive: 'compass' },
        { name: 'restaurants', title: 'Restoranlar', icon: 'restaurant-outline', iconActive: 'restaurant' },
        { name: 'stores', title: 'Mağazalar', icon: 'storefront-outline', iconActive: 'storefront' },
        { name: 'search', title: 'Axtarış', icon: 'search-outline', iconActive: 'search' },
        { name: 'profile', title: 'Profil', icon: 'person-outline', iconActive: 'person' },
      ]}
    />
  );
}
