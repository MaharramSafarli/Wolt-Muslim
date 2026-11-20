import { Linking } from 'react-native';
import { ProfileScreen } from '@/components/ProfileScreen';
import { Card, ListItem } from '@/components/ui';
import { PARTNER_CONTACT } from '@/config';
import { space } from '@/theme';

export default function SellerProfile() {
  return (
    <ProfileScreen subtitle="Satıcı">
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: space.lg }}>
        <ListItem icon="chatbubbles-outline" title="Dəstək ilə əlaqə" subtitle="WhatsApp" onPress={() => Linking.openURL(`https://wa.me/${PARTNER_CONTACT.whatsapp}`)} />
      </Card>
    </ProfileScreen>
  );
}
