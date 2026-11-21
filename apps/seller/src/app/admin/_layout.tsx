import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@halalgo/shared';

export default function AdminLayout() {
  const user = useAuth((s) => s.user);
  if (!user || user.role !== 'ADMIN') return <Redirect href="/login" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
