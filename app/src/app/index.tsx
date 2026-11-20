import { Redirect } from 'expo-router';
import { useAuth } from '@/store/auth';

/** Opens a different app structure depending on who logged in. */
export default function Index() {
  const user = useAuth((s) => s.user);
  if (!user) return <Redirect href="/login" />;
  switch (user.role) {
    case 'BUYER':
      return <Redirect href="/buyer" />;
    case 'COURIER':
      return <Redirect href="/courier" />;
    case 'SELLER':
      return <Redirect href="/seller" />;
    case 'ADMIN':
      return <Redirect href="/admin" />;
  }
}
