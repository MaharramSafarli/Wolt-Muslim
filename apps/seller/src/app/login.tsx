import { Redirect, router } from 'expo-router';
import { Text } from 'react-native';
import { BRAND, Button, Card, LoginScreen, colors, font, space, useAuth } from '@halalgo/shared';

/** Sellers (and the admin) log in here. There is no sign-up: new businesses contact us. */
export default function Login() {
  const user = useAuth((s) => s.user);
  if (user) return <Redirect href={user.role === 'ADMIN' ? '/admin' : '/'} />;
  return (
    <LoginScreen
      title={`${BRAND} Biznes`}
      subtitle="Restoran və mağazalar üçün 🏪"
      roles={['SELLER', 'ADMIN']}
      footer={
        <Card style={{ backgroundColor: colors.bgSoft, borderWidth: 0, marginTop: space.lg }}>
          <Text style={font.h3}>Hesabınız yoxdur?</Text>
          <Text style={[font.small, { marginTop: 4, marginBottom: space.md }]}>Satıcı hesabları komandamız tərəfindən açılır. Bizə yazın, sizinlə əlaqə saxlayaq.</Text>
          <Button title="Tərəfdaş ol" variant="secondary" size="md" onPress={() => router.push('/partner')} />
        </Card>
      }
    />
  );
}
