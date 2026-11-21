import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { collection, deleteDoc, doc, query } from 'firebase/firestore';
import { Button, Card, Empty, IconButton, ListItem, Loading, Screen, colors, db, useAuth, useQueryDocs, type Address } from '@halalgo/shared';
import { useDelivery } from '@/store/delivery';

export default function Addresses() {
  const uid = useAuth((s) => s.user?.id);
  const { location, setLocation } = useDelivery();
  const { data, loading } = useQueryDocs<Address>(uid ? query(collection(db, `users/${uid}/addresses`)) : null, `addr-${uid}`);

  return (
    <Screen back title="Ünvanlarım" footer={<Button title="Yeni ünvan əlavə et" icon="add" onPress={() => router.push('/address-new')} />}>
      {loading ? (
        <Loading />
      ) : !data.length ? (
        <Empty icon="location-outline" title="Ünvan yoxdur" text="Çatdırılma üçün ünvan əlavə edin." />
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {data.map((a) => (
            <ListItem
              key={a.id}
              icon={a.label === 'İş' ? 'briefcase-outline' : 'home-outline'}
              title={a.street}
              subtitle={[a.label, a.details].filter(Boolean).join(' · ')}
              onPress={() => {
                setLocation({ addressId: a.id, label: a.label, street: a.street, details: a.details, lat: a.lat, lng: a.lng });
                router.back();
              }}
              right={
                location?.addressId === a.id ? (
                  <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                ) : (
                  <IconButton icon="trash-outline" size={34} color={colors.danger} onPress={() => deleteDoc(doc(db, `users/${uid}/addresses/${a.id}`))} />
                )
              }
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
