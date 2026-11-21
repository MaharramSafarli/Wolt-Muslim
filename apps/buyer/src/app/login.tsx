import { Redirect, router } from 'expo-router';
import { BRAND, Button, Card, LoginScreen, colors, font, space, useAuth } from '@halalgo/shared';
import { Text } from 'react-native';

export default function Login() {
  const user = useAuth((s) => s.user);
  if (user) return <Redirect href="/" />;
  return (
    <LoginScreen
      title={BRAND}
      subtitle="Sevdiyin yeməklər qapına qədər 🛵"
      roles={['BUYER']}
      registerLabel="Qeydiyyat"
      footer={
        <Card style={{ backgroundColor: colors.bgSoft, borderWidth: 0, marginTop: space.md }}>
          <Text style={font.h3}>Biznesiniz var? 🏪</Text>
          <Text style={[font.small, { marginTop: 4, marginBottom: space.md }]}>Restoranınızı və ya mağazanızı {BRAND}-ya əlavə edin. Bizə yazın, sizinlə əlaqə saxlayaq.</Text>
          <Button title="Tərəfdaş ol" variant="secondary" size="md" onPress={() => router.push('/partner')} />
        </Card>
      }
    />
  );
}
