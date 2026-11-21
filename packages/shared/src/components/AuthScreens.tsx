import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { isValidPhone } from '../format';
import { colors, font, radius, space } from '../theme';
import type { Role, Vehicle } from '../types';
import { vehicleEmoji, vehicleLabel } from '../format';
import { Screen } from './Screen';
import { Button, Chip, ErrorText, Input, Row } from './ui';

/** Blue hero login used by all three apps. */
export function LoginScreen({ title, subtitle, roles, registerLabel, footer }: { title: string; subtitle: string; roles: Role[]; registerLabel?: string; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const login = useAuth((s) => s.login);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await login(phone, password, roles);
      router.replace('/' as never);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.primary }} behavior="height">
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top }} keyboardShouldPersistTaps="handled">
        <View style={{ padding: space.xl, paddingTop: space.xxl * 1.5, paddingBottom: space.xxl }}>
          <Text style={{ fontSize: 42, fontWeight: '900', color: '#fff', letterSpacing: -1.5 }}>{title}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 17, marginTop: 6 }}>{subtitle}</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, paddingBottom: insets.bottom + space.xl }}>
          <Text style={[font.h2, { marginBottom: space.lg }]}>Daxil ol</Text>
          <Input label="Telefon nömrəsi" placeholder="+994 50 123 45 67" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoComplete="tel" />
          <Input label="Şifrə" placeholder="••••••" secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={submit} />
          <ErrorText error={error} />
          <Button title="Daxil ol" onPress={submit} loading={loading} disabled={!phone || !password} />
          {registerLabel && (
            <Pressable onPress={() => router.push('/register' as never)} style={{ paddingVertical: space.lg, alignItems: 'center' }}>
              <Text style={{ color: colors.textSecondary }}>
                Hesabın yoxdur? <Text style={{ color: colors.primary, fontWeight: '700' }}>{registerLabel}</Text>
              </Text>
            </Pressable>
          )}
          {footer}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function RegisterScreen({ role, intro }: { role: 'BUYER' | 'COURIER'; intro?: string }) {
  const register = useAuth((s) => s.register);
  const [vehicle, setVehicle] = useState<Vehicle>('SCOOTER');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const submit = async () => {
    if (!isValidPhone(phone)) return setError(new Error('Telefon nömrəsi düzgün deyil'));
    setLoading(true);
    setError(null);
    try {
      await register({ name, phone, password, role, vehicle });
      router.replace('/' as never);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen title="Qeydiyyat" back>
      {intro ? <Text style={[font.body, { color: colors.textSecondary, marginBottom: space.lg }]}>{intro}</Text> : null}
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
        </>
      )}
      <ErrorText error={error} />
      <Button title="Qeydiyyatdan keç" onPress={submit} loading={loading} disabled={name.trim().length < 2 || !phone || password.length < 6} />
    </Screen>
  );
}
