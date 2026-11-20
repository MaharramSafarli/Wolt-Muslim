import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Card, Empty, Loading } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import type { AppNotification } from '@/lib/types';
import { colors, font, space } from '@/theme';

export default function Notifications() {
  const qc = useQueryClient();
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<{ items: AppNotification[]; unread: number }>('/notifications'),
  });
  const readAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  useEffect(() => {
    if (data?.unread) readAll.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.unread]);

  return (
    <Screen title="Bildirişlər" back onRefresh={refetch} refreshing={isRefetching}>
      {isLoading ? (
        <Loading />
      ) : !data?.items.length ? (
        <Empty icon="notifications-off-outline" title="Bildiriş yoxdur" text="Sifarişlərinizlə bağlı yeniliklər burada görünəcək." />
      ) : (
        data.items.map((n) => (
          <Card
            key={n.id}
            style={{ marginBottom: space.sm, borderColor: n.read ? colors.border : colors.primary }}
            onPress={n.orderId ? () => router.push({ pathname: '/order/[id]', params: { id: n.orderId! } }) : undefined}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
              <Text style={[font.h3, { flex: 1 }]}>{n.title}</Text>
              <Text style={font.tiny}>{dateTime(n.createdAt)}</Text>
            </View>
            <Text style={[font.small, { marginTop: 4 }]}>{n.body}</Text>
          </Card>
        ))
      )}
    </Screen>
  );
}
