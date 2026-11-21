import { Linking } from 'react-native';
import { Card, ListItem, PARTNER_CONTACT, ProfileScreen, space } from '@halalgo/shared';

export default function SellerProfile() {
  return (
    <ProfileScreen subtitle="Satıcı">
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: space.lg }}>
        <ListItem icon="chatbubbles-outline" title="Dəstək ilə əlaqə" subtitle="WhatsApp" onPress={() => Linking.openURL(`https://wa.me/${PARTNER_CONTACT.whatsapp}`)} />
      </Card>
    </ProfileScreen>
  );
}
