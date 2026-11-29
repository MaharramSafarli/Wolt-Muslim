import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { useAuth } from './auth';
import { db } from './firebase';
import { setupNotifications, showPhoneNotification } from './push';
import type { AppNotification, WithId } from './types';

interface NotifState {
  banner: WithId<AppNotification> | null;
  unread: number;
  hide: () => void;
}
export const useNotifications = create<NotifState>((set) => ({ banner: null, unread: 0, hide: () => set({ banner: null }) }));

/**
 * Listens to the user's notifications while the app is running (foreground or background):
 * in-app banner when open, phone notification when in the background. Mount once per app.
 * (Free setup: no push server, so nothing arrives after Android fully closes the app.)
 */
export function useNotificationFeed() {
  const uid = useAuth((s) => s.user?.id);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const orderId = r.notification.request.content.data?.orderId;
      if (typeof orderId === 'string') router.push({ pathname: '/order/[id]', params: { id: orderId } } as never);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!uid) return;
    setupNotifications();
    const startedAt = Date.now();
    const seen = new Set<string>();
    const unsubUnread = onSnapshot(query(collection(db, `users/${uid}/notifications`), where('read', '==', false), limit(99)), (s) =>
      useNotifications.setState({ unread: s.size }),
    );
    const unsubLatest = onSnapshot(query(collection(db, `users/${uid}/notifications`), orderBy('createdAt', 'desc'), limit(10)), (s) => {
      const fresh = s.docs
        .map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as AppNotification) }))
        .filter((n) => !seen.has(n.id) && (n.createdAt?.toMillis() ?? Date.now()) >= startedAt - 5000);
      s.docs.forEach((d) => seen.add(d.id));
      if (!fresh.length) return;
      const n = fresh[0];
      if (AppState.currentState === 'active') {
        useNotifications.setState({ banner: n });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        fresh.reverse().forEach((x) => showPhoneNotification(x.title, x.body, x.orderId ? { orderId: x.orderId } : undefined));
      }
    });
    return () => {
      unsubUnread();
      unsubLatest();
    };
  }, [uid]);
}
