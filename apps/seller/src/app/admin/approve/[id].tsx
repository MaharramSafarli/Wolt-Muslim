import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, Text } from 'react-native';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  AppMap, Button, Card, Chip, DEFAULT_LOCATION, ErrorText, Input, Row, Screen, colors, createLoginForOther, createSellerStore, db, emulatorHost, errorMessage,
  firebaseOptions, font, isValidPhone, normalizePhone, parseAzn, randomPassword, space, useDoc, type PartnerApplication,
} from '@halalgo/shared';

/** Create a seller login + store (from an application, or id "new" for a direct add). */
export default function ApproveSeller() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const { data: app } = useDoc<PartnerApplication>(isNew ? null : `partnerApplications/${id}`);
  const [f, setF] = useState({ ownerName: '', phone: '', storeName: '', address: '', tags: '', deliveryFee: '1,99', minOrder: '5,00', password: '' });
  const [type, setType] = useState<'RESTAURANT' | 'STORE'>('RESTAURANT');
  const [point, setPoint] = useState(DEFAULT_LOCATION);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [result, setResult] = useState<{ phone: string; tempPassword: string | null; storeName: string } | null>(null);

  useEffect(() => {
    if (!app) return;
    setF((s) => ({ ...s, ownerName: app.contactName, phone: app.phone, storeName: app.businessName, address: app.address }));
    setType(/market|mağaza|aptek|çörək/i.test(app.category) ? 'STORE' : 'RESTAURANT');
  }, [app]);
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const submit = async () => {
    if (!isValidPhone(f.phone)) return setError(new Error('Telefon nömrəsi düzgün deyil'));
    if (f.password && f.password.length < 6) return setError(new Error('Şifrə ən azı 6 simvol olmalıdır'));
    setLoading(true);
    setError(null);
    try {
      const phone = normalizePhone(f.phone);
      const password = f.password || randomPassword();
      // 1) the seller's login (a separate connection, so the admin stays logged in)
      const created = await createLoginForOther(firebaseOptions, phone, password, emulatorHost);
      let uid: string;
      let isNewUser = true;
      if ('uid' in created) uid = created.uid;
      else {
        // number already has an account: allowed only if it is a seller (adds another store)
        const existing = await getDocs(query(collection(db, 'users'), where('phone', '==', phone), where('role', '==', 'SELLER'), limit(1)));
        if (existing.empty) throw new Error('Bu nömrə başqa hesabda istifadə olunur');
        uid = existing.docs[0].id;
        isNewUser = false;
      }
      // 2) profile + store
      await createSellerStore(db, uid, f.ownerName.trim(), {
        applicationId: isNew ? undefined : id,
        storeName: f.storeName.trim(),
        type,
        tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
        address: f.address.trim(),
        lat: point.lat,
        lng: point.lng,
        phone,
        deliveryFee: parseAzn(f.deliveryFee) || 0,
        minOrder: parseAzn(f.minOrder) || 0,
      }, isNewUser);
      setResult({ phone, tempPassword: isNewUser ? password : null, storeName: f.storeName });
    } catch (e) {
      setError(new Error(errorMessage(e)));
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    const msg = `${result.storeName} üçün Halal Go Biznes hesabınız hazırdır.\nTelefon: ${result.phone}\n${result.tempPassword ? `Şifrə: ${result.tempPassword}` : ''}`;
    return (
      <Screen back title="Hesab yaradıldı">
        <Card style={{ backgroundColor: colors.successSoft, borderWidth: 0 }}>
          <Text style={font.h2}>✅ {result.storeName}</Text>
          <Text style={[font.body, { marginTop: space.md }]}>Satıcıya bu giriş məlumatlarını göndərin:</Text>
          <Text style={[font.h3, { marginTop: space.sm }]}>Telefon: {result.phone}</Text>
          <Text style={font.h3}>{result.tempPassword ? `Şifrə: ${result.tempPassword}` : 'Mövcud satıcı hesabı — şifrə dəyişmədi'}</Text>
          <Text style={[font.small, { marginTop: space.md }]}>Məkan bağlı yaradılıb. Satıcı "Halal Go Biznes" tətbiqində menyunu əlavə edib məkanı açacaq.</Text>
        </Card>
        <Button title="Məlumatı göndər (WhatsApp, SMS…)" icon="share-outline" variant="secondary" style={{ marginTop: space.lg }} onPress={() => Share.share({ message: msg })} />
        <Button title="Hazırdır" style={{ marginTop: space.md }} onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen back title={isNew ? 'Yeni satıcı' : 'Satıcı hesabı aç'} footer={<Button title="Hesab və məkan yarat" loading={loading} disabled={!f.ownerName || !f.phone || !f.storeName || !f.address} onPress={submit} />}>
      <Input label="Sahibin adı" value={f.ownerName} onChangeText={set('ownerName')} />
      <Input label="Telefon (giriş üçün)" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Input label="Şifrə (boş qalsa avtomatik yaradılır)" value={f.password} onChangeText={set('password')} />
      <Input label="Məkanın adı" value={f.storeName} onChangeText={set('storeName')} />
      <Row gap={space.sm} style={{ marginBottom: space.md }}>
        <Chip label="🍽️ Restoran" active={type === 'RESTAURANT'} onPress={() => setType('RESTAURANT')} />
        <Chip label="🛒 Mağaza" active={type === 'STORE'} onPress={() => setType('STORE')} />
      </Row>
      <Input label="Teqlər (vergüllə)" value={f.tags} onChangeText={set('tags')} placeholder="Döner, Fast food" />
      <Row gap={space.md}>
        <Input label="Çatdırılma ₼" value={f.deliveryFee} onChangeText={set('deliveryFee')} keyboardType="decimal-pad" style={{ minWidth: 130 }} />
        <Input label="Min. sifariş ₼" value={f.minOrder} onChangeText={set('minOrder')} keyboardType="decimal-pad" style={{ minWidth: 130 }} />
      </Row>
      <Input label="Ünvan" value={f.address} onChangeText={set('address')} />
      <Text style={[font.small, { marginBottom: space.sm }]}>Məkanın yerini xəritədə seçin</Text>
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: space.lg }}>
        <AppMap markers={[{ id: 'store', ...point, kind: 'store' }]} fit={false} center={point} zoom={14} onPick={setPoint} height={240} />
      </Card>
      <ErrorText error={error} />
    </Screen>
  );
}
