import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BRAND, PARTNER_CONTACT } from '../config';
import { db } from '../firebase';
import { isValidPhone, normalizePhone } from '../format';
import { colors, font, space } from '../theme';
import { Screen } from './Screen';
import { Button, Card, Chip, Empty, ErrorText, Input, ListItem, Row } from './ui';

const CATEGORIES = ['Restoran', 'Kafe', 'Market', 'Çörəkxana', 'Aptek', 'Digər'];

/** Sellers can't sign up: they contact us, and an admin creates their account. */
export function PartnerScreen() {
  const [f, setF] = useState({ businessName: '', contactName: '', phone: '', email: '', address: '', category: 'Restoran', message: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const submit = async () => {
    if (!isValidPhone(f.phone)) return setError(new Error('Telefon nömrəsi düzgün deyil'));
    setLoading(true);
    setError(null);
    try {
      await addDoc(collection(db, 'partnerApplications'), {
        businessName: f.businessName.trim(),
        contactName: f.contactName.trim(),
        phone: normalizePhone(f.phone),
        email: f.email.trim() || null,
        address: f.address.trim(),
        category: f.category,
        message: f.message.trim() || null,
        status: 'NEW',
        createdAt: serverTimestamp(),
      });
      setSent(true);
    } catch {
      setError(new Error('Göndərmək mümkün olmadı. Yenidən cəhd edin.'));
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
    <Screen title="Tərəfdaş ol" back>
      <Text style={[font.body, { color: colors.textSecondary, marginBottom: space.lg }]}>
        Restoranınızı və ya mağazanızı {BRAND} ilə minlərlə müştəriyə çatdırın. Bizə yazın — əlaqə saxlayıb hesabınızı açaq.
      </Text>
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: space.xl }}>
        <ListItem icon="logo-whatsapp" title="WhatsApp-da yazın" subtitle={PARTNER_CONTACT.phone} onPress={() => Linking.openURL(`https://wa.me/${PARTNER_CONTACT.whatsapp}`)} />
        <ListItem icon="call-outline" title="Zəng edin" subtitle={PARTNER_CONTACT.phone} onPress={() => Linking.openURL(`tel:${PARTNER_CONTACT.phone}`)} />
        <ListItem icon="mail-outline" title="E-poçt göndərin" subtitle={PARTNER_CONTACT.email} onPress={() => Linking.openURL(`mailto:${PARTNER_CONTACT.email}`)} />
      </Card>
      <Card>
        <Text style={[font.h3, { marginBottom: space.md }]}>və ya formu doldurun</Text>
        <Input label="Biznesin adı" value={f.businessName} onChangeText={set('businessName')} />
        <Input label="Əlaqə şəxsi" value={f.contactName} onChangeText={set('contactName')} />
        <Input label="Telefon" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="+994 50 123 45 67" />
        <Input label="E-poçt (istəyə bağlı)" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
        <Input label="Ünvan" value={f.address} onChangeText={set('address')} />
        <Text style={[font.small, { marginBottom: space.sm, fontWeight: '600' }]}>Kateqoriya</Text>
        <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={c} active={f.category === c} onPress={() => set('category')(c)} />
          ))}
        </Row>
        <Input label="Mesaj" value={f.message} onChangeText={set('message')} multiline placeholder="Biznesiniz haqqında qısa məlumat" />
        <ErrorText error={error} />
        <Button title="Müraciət göndər" onPress={submit} loading={loading} disabled={f.businessName.trim().length < 2 || f.contactName.trim().length < 2 || !f.phone || f.address.trim().length < 3} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: space.lg, alignItems: 'center' }}>
        <Ionicons name="shield-checkmark-outline" size={16} color={colors.textMuted} />
        <Text style={font.tiny}>Məlumatlarınız yalnız sizinlə əlaqə üçün istifadə olunur.</Text>
      </View>
    </Screen>
  );
}
