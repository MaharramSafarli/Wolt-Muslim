import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Button, Chip, ErrorText, Input, Row } from '@/components/ui';
import { api } from '@/lib/api';
import { vehicleEmoji, vehicleLabel } from '@/lib/format';
import type { User, Vehicle } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { colors, font, radius, space } from '@/theme';

export default function Register() {
  const setSession = useAuth((s) => s.setSession);
  const [role, setRole] = useState<'BUYER' | 'COURIER'>('BUYER');
  const [vehicle, setVehicle] = useState<Vehicle>('SCOOTER');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.post<{ token: string; user: User }>('/auth/register', { name, phone, password, role, vehicle: role === 'COURIER' ? vehicle : undefined });
      await setSession(r.token, r.user);
      router.replace('/');
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen title="Qeydiyyat" back contentStyle={{ maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <Text style={[font.small, { marginBottom: space.sm }]}>Kim kimi qeydiyyatdan keçirsiniz?</Text>
      <Row gap={space.md} style={{ marginBottom: space.xl }}>
        {(
          [
            ['BUYER', '🛍️', 'Müştəri', 'Yemək və məhsul sifariş et'],
            ['COURIER', '🛵', 'Kuryer', 'Çatdır və qazan'],
          ] as const
        ).map(([r, e, t, d]) => (
          <View
            key={r}
            onTouchEnd={() => setRole(r)}
            style={{
              flex: 1,
              padding: space.lg,
              borderRadius: radius.lg,
              borderWidth: 2,
              borderColor: role === r ? colors.primary : colors.border,
              backgroundColor: role === r ? colors.primarySoft : colors.bg,
            }}
          >
            <Text style={{ fontSize: 28 }}>{e}</Text>
            <Text style={[font.h3, { marginTop: 6 }]}>{t}</Text>
            <Text style={font.small}>{d}</Text>
          </View>
        ))}
      </Row>

      <Input label="Ad, soyad" value={name} onChangeText={setName} placeholder="Aysel Məmmədova" />
      <Input label="Telefon nömrəsi" value={phone} onChangeText={setPhone} placeholder="+994 50 123 45 67" keyboardType="phone-pad" />
      <Input label="Şifrə" value={password} onChangeText={setPassword} placeholder="Ən azı 6 simvol" secureTextEntry />

      {role === 'COURIER' && (
        <>
          <Text style={[font.small, { marginBottom: space.sm }]}>Nəqliyyat vasitəsi</Text>
          <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
            {(Object.keys(vehicleLabel) as Vehicle[]).map((v) => (
              <Chip key={v} label={vehicleLabel[v]} icon={vehicleEmoji[v]} active={vehicle === v} onPress={() => setVehicle(v)} />
            ))}
          </Row>
          <Text style={[font.small, { marginBottom: space.lg }]}>Kuryer hesabları admin tərəfindən təsdiqləndikdən sonra aktiv olur.</Text>
        </>
      )}

      <ErrorText error={error} />
      <Button title="Qeydiyyatdan keç" onPress={submit} loading={loading} disabled={!name || !phone || password.length < 6} />
    </Screen>
  );
}
