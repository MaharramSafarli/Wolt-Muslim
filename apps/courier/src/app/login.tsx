import { Redirect } from 'expo-router';
import { BRAND, LoginScreen, useAuth } from '@halalgo/shared';

export default function Login() {
  const user = useAuth((s) => s.user);
  if (user) return <Redirect href="/" />;
  return <LoginScreen title={`${BRAND} Kuryer`} subtitle="Çatdır və qazan 🛵" roles={['COURIER']} registerLabel="Kuryer ol" />;
}
