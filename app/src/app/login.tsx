import { Link, Redirect, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, ErrorText, Input } from '@/components/ui';
import { APP_NAME } from '@/config';
import { api } from '@/lib/api';
import type { User } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { colors, font, radius, space } from '@/theme';

export default function Login() {
  const insets = useSafeAreaInsets();
  const { user, setSession } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  if (user) return <Redirect href="/" />;

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.post<{ token: string; user: User }>('/auth/login', { phone, password });
      await setSession(r.token, r.user);
      router.replace('/');
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.primary }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top }} keyboardShouldPersistTaps="handled">
        <View style={{ padding: space.xl, paddingTop: space.xxl * 1.5, paddingBottom: space.xxl }}>
          <Text style={{ fontSize: 44, fontWeight: '900', color: '#fff', letterSpacing: -1.5 }}>{APP_NAME}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 17, marginTop: 6 }}>Sevdiyin yeməklər qapına qədər 🛵</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, paddingBottom: insets.bottom + space.xl }}>
          <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center' }}>
            <Text style={[font.h2, { marginBottom: space.lg }]}>Daxil ol</Text>
            <Input label="Telefon nömrəsi" placeholder="+994 50 123 45 67" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoComplete="tel" />
            <Input label="Şifrə" placeholder="••••••" secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={submit} />
            <ErrorText error={error} />
            <Button title="Daxil ol" onPress={submit} loading={loading} disabled={!phone || !password} />
            <Link href="/register" asChild>
              <Pressable style={{ paddingVertical: space.lg, alignItems: 'center' }}>
                <Text style={{ color: colors.textSecondary }}>
                  Hesabın yoxdur? <Text style={{ color: colors.primary, fontWeight: '700' }}>Qeydiyyat</Text>
                </Text>
              </Pressable>
            </Link>

            <Card style={{ backgroundColor: colors.bgSoft, borderWidth: 0, marginTop: space.md }}>
              <Text style={font.h3}>Biznesiniz var? 🏪</Text>
              <Text style={[font.small, { marginTop: 4, marginBottom: space.md }]}>
                Restoranınızı və ya mağazanızı {APP_NAME}-ya əlavə edin. Bizə yazın, sizinlə əlaqə saxlayaq.
              </Text>
              <Button title="Tərəfdaş ol" variant="secondary" size="md" onPress={() => router.push('/partner')} />
            </Card>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
