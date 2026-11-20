import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/store/auth';

export default function CourierLayout() {
  const user = useAuth((s) => s.user);
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'COURIER') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
