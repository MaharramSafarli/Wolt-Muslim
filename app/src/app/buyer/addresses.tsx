import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Screen } from '@/components/Screen';
import { Button, Card, Empty, IconButton, ListItem, Loading } from '@/components/ui';
import { api } from '@/lib/api';
import type { Address } from '@/lib/types';
import { useDelivery } from '@/store/delivery';
import { colors, space } from '@/theme';
import { Ionicons } from '@expo/vector-icons';

export default function Addresses() {
  const qc = useQueryClient();
  const { location, setLocation } = useDelivery();
  const { data, isLoading } = useQuery({ queryKey: ['addresses'], queryFn: () => api.get<Address[]>('/addresses') });
  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/addresses/${id}`),
    onSuccess: (_r, id) => {
      if (location?.addressId === id) setLocation(null);
      qc.invalidateQueries({ queryKey: ['addresses'] });
    },
  });

  return (
    <Screen back title="Ünvanlarım" footer={<Button title="Yeni ünvan əlavə et" icon="add" onPress={() => router.push('/buyer/address-new')} />}>
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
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
                  <IconButton icon="trash-outline" size={34} color={colors.danger} onPress={() => remove.mutate(a.id)} />
                )
              }
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
