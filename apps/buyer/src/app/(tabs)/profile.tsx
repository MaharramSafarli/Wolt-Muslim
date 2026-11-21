import { router } from 'expo-router';
import { Card, ListItem, ProfileScreen, space } from '@halalgo/shared';
import { useCart } from '@/store/cart';
import { useDelivery } from '@/store/delivery';

export default function Profile() {
  return (
    <ProfileScreen
      onLogout={() => {
        useCart.getState().clear();
        useDelivery.getState().setLocation(null);
      }}
    >
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: space.lg }}>
        <ListItem icon="receipt-outline" title="Sifarişlərim" onPress={() => router.push('/orders')} />
        <ListItem icon="location-outline" title="Ünvanlarım" onPress={() => router.push('/addresses')} />
        <ListItem icon="heart-outline" title="Sevimlilər" onPress={() => router.push('/favorites')} />
        <ListItem icon="storefront-outline" title="Tərəfdaş ol" subtitle="Restoran və ya mağazanızı əlavə edin" onPress={() => router.push('/partner')} />
      </Card>
    </ProfileScreen>
  );
}
