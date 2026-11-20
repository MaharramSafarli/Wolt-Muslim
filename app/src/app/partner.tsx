import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Button, Card, Chip, Empty, ErrorText, Input, ListItem, Row } from '@/components/ui';
import { APP_NAME, PARTNER_CONTACT } from '@/config';
import { api } from '@/lib/api';
import { colors, font, space } from '@/theme';

const CATEGORIES = ['Restoran', 'Kafe', 'Market', 'Çörəkxana', 'Aptek', 'Digər'];

/** Sellers cannot register on their own: they contact us and an admin creates their account. */
export default function Partner() {
  const [form, setForm] = useState({ businessName: '', contactName: '', phone: '', email: '', address: '', category: 'Restoran', message: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await api.post('/partner-applications', form);
      setSent(true);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  if (sent)
    return (
      <Screen back scroll={false}>
        <Empty icon="checkmark-circle-outline" title="Müraciətiniz göndərildi!" text="Komandamız 1–2 iş günü ərzində sizinlə əlaqə saxlayacaq." />
      </Screen>
    );

  return (
    <Screen title="Tərəfdaş ol" back contentStyle={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}>
      <Text style={[font.body, { color: colors.textSecondary, marginBottom: space.lg }]}>
        Restoranınızı və ya mağazanızı {APP_NAME} ilə minlərlə müştəriyə çatdırın. Bizə yazın — əlaqə saxlayıb hesabınızı açaq.
      </Text>

      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: space.xl }}>
        <ListItem icon="logo-whatsapp" title="WhatsApp-da yazın" subtitle={PARTNER_CONTACT.phone} onPress={() => Linking.openURL(`https://wa.me/${PARTNER_CONTACT.whatsapp}`)} />
        <ListItem icon="call-outline" title="Zəng edin" subtitle={PARTNER_CONTACT.phone} onPress={() => Linking.openURL(`tel:${PARTNER_CONTACT.phone}`)} />
        <ListItem icon="mail-outline" title="E-poçt göndərin" subtitle={PARTNER_CONTACT.email} onPress={() => Linking.openURL(`mailto:${PARTNER_CONTACT.email}`)} />
      </Card>

      <Card>
        <Text style={[font.h3, { marginBottom: space.md }]}>və ya formu doldurun</Text>
        <Input label="Biznesin adı" value={form.businessName} onChangeText={set('businessName')} />
        <Input label="Əlaqə şəxsi" value={form.contactName} onChangeText={set('contactName')} />
        <Input label="Telefon" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="+994 50 123 45 67" />
        <Input label="E-poçt (istəyə bağlı)" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
        <Input label="Ünvan" value={form.address} onChangeText={set('address')} />
        <Text style={[font.small, { marginBottom: space.sm, fontWeight: '600' }]}>Kateqoriya</Text>
        <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={c} active={form.category === c} onPress={() => set('category')(c)} />
          ))}
        </Row>
        <Input label="Mesaj" value={form.message} onChangeText={set('message')} multiline placeholder="Biznesiniz haqqında qısa məlumat" />
        <ErrorText error={error} />
        <Button title="Müraciət göndər" onPress={submit} loading={loading} disabled={!form.businessName || !form.contactName || !form.phone || !form.address} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: space.lg, alignItems: 'center' }}>
        <Ionicons name="shield-checkmark-outline" size={16} color={colors.textMuted} />
        <Text style={font.tiny}>Məlumatlarınız yalnız sizinlə əlaqə üçün istifadə olunur.</Text>
      </View>
    </Screen>
  );
}
