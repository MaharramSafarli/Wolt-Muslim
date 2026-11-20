import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { api } from '@/lib/api';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import type { AppNotification, Order } from '@/lib/types';
import { useAuth } from '@/store/auth';

/* In-app banner shown at the top when a notification arrives while the app is open */
interface BannerState {
  current: AppNotification | null;
  show: (n: AppNotification) => void;
  hide: () => void;
}
export const useBanner = create<BannerState>((set) => ({
  current: null,
  show: (current) => set({ current }),
  hide: () => set({ current: null }),
}));

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false, // we show our own in-app banner while the app is open
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function registerPush() {
  if (Platform.OS === 'web' || !Device.isDevice) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Sifarişlər',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api.post('/auth/push-token', { token: data });
  } catch (e) {
    // Push needs an EAS projectId (eas init) and a real device; in-app notifications still work.
    console.log('Push registration skipped:', (e as Error).message);
  }
}

/** Connects the socket after login and keeps cached data in sync with live events. */
export function useRealtime() {
  const token = useAuth((s) => s.token);
  const qc = useQueryClient();

  useEffect(() => {
    if (!token) return;
    const socket = connectSocket(token);

    socket.on('order:updated', (order: Order) => {
      qc.setQueryData(['order', order.id], order);
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['seller'] });
      qc.invalidateQueries({ queryKey: ['courier'] });
      qc.invalidateQueries({ queryKey: ['admin'] });
    });

    socket.on(
      'courier:location',
      (d: { orderId: string; lat: number; lng: number; heading: number | null; estimatedDeliveryAt: string | null }) => {
        qc.setQueryData<Order>(['order', d.orderId], (o) =>
          o && o.courier
            ? {
                ...o,
                estimatedDeliveryAt: d.estimatedDeliveryAt ?? o.estimatedDeliveryAt,
                courier: { ...o.courier, courier: { ...(o.courier.courier ?? { vehicle: 'SCOOTER', lastSeenAt: null }), lat: d.lat, lng: d.lng, heading: d.heading } },
              }
            : o,
        );
      },
    );

    socket.on('notification', (n: AppNotification) => {
      useBanner.getState().show(n);
      qc.invalidateQueries({ queryKey: ['notifications'] });
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    });

    socket.on('courier:offer', () => qc.invalidateQueries({ queryKey: ['courier'] }));
    socket.on('courier:offer_expired', () => qc.invalidateQueries({ queryKey: ['courier'] }));
    socket.on('connect', () => qc.invalidateQueries()); // catch up after reconnect

    registerPush();
    return () => disconnectSocket();
  }, [token, qc]);
}
