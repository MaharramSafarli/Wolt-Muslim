import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Card, Divider, ListItem } from '@/components/ui';
import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';
import { useDelivery } from '@/store/delivery';
import { colors, font, space } from '@/theme';

export default function Profile() {
  const { user, logout } = useAuth();
  return (
    <Screen title="Profil">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, marginBottom: space.xl }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 26, fontWeight: '800', color: colors.primary }}>{user?.name[0]}</Text>
        </View>
        <View>
          <Text style={font.h2}>{user?.name}</Text>
          <Text style={font.small}>{user?.phone}</Text>
        </View>
      </View>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <ListItem icon="receipt-outline" title="Sifarişlərim" onPress={() => router.push('/buyer/orders')} />
        <ListItem icon="location-outline" title="Ünvanlarım" onPress={() => router.push('/buyer/addresses')} />
        <ListItem icon="heart-outline" title="Sevimlilər" onPress={() => router.push('/buyer/favorites')} />
        <ListItem icon="notifications-outline" title="Bildirişlər" onPress={() => router.push('/notifications')} />
      </Card>
      <Card style={{ padding: 0, overflow: 'hidden', marginTop: space.lg }}>
        <ListItem icon="storefront-outline" title="Tərəfdaş ol" subtitle="Restoran və ya mağazanızı əlavə edin" onPress={() => router.push('/partner')} />
        <Divider style={{ marginVertical: 0 }} />
        <ListItem
          icon="log-out-outline"
          title="Çıxış"
          danger
          onPress={async () => {
            useCart.getState().clear();
            useDelivery.getState().setLocation(null);
            await logout();
            router.replace('/login');
          }}
        />
      </Card>
    </Screen>
  );
}
