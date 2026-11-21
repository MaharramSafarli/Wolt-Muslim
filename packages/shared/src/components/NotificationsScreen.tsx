import { router } from 'expo-router';
import { collection, doc, limit, orderBy, query, writeBatch } from 'firebase/firestore';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useAuth } from '../auth';
import { db } from '../firebase';
import { dateTime } from '../format';
import { useQueryDocs } from '../hooks';
import { colors, font, space } from '../theme';
import type { AppNotification } from '../types';
import { Screen } from './Screen';
import { Card, Empty, Loading } from './ui';

export function NotificationsScreen() {
  const uid = useAuth((s) => s.user?.id);
  const { data, loading } = useQueryDocs<AppNotification>(
    uid ? query(collection(db, `users/${uid}/notifications`), orderBy('createdAt', 'desc'), limit(100)) : null,
    `notifs-${uid}`,
  );
  const unreadIds = data.filter((n) => !n.read).map((n) => n.id).join(',');
  useEffect(() => {
    if (!uid || !unreadIds) return;
    const b = writeBatch(db);
    unreadIds.split(',').forEach((id) => b.update(doc(db, `users/${uid}/notifications/${id}`), { read: true }));
    b.commit().catch(() => {});
  }, [uid, unreadIds]);

  return (
    <Screen title="Bildirişlər" back>
      {loading ? (
        <Loading />
      ) : !data.length ? (
        <Empty icon="notifications-off-outline" title="Bildiriş yoxdur" text="Sifarişlərlə bağlı yeniliklər burada görünəcək." />
      ) : (
        data.map((n) => (
          <Card
            key={n.id}
            style={{ marginBottom: space.sm, borderColor: n.read ? colors.border : colors.primary }}
            onPress={n.orderId ? () => router.push({ pathname: '/order/[id]', params: { id: n.orderId! } } as never) : undefined}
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
