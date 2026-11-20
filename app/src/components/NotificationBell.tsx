import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import type { AppNotification } from '@/lib/types';
import { IconButton } from './ui';

export function NotificationBell() {
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<{ items: AppNotification[]; unread: number }>('/notifications'),
  });
  return <IconButton icon="notifications-outline" onPress={() => router.push('/notifications')} badge={data?.unread} />;
}
