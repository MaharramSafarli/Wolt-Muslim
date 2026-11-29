import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { useAuth } from './auth';
import { pushEnabled, registerPushToken, setupNotifications, showPhoneNotification } from './push';
import { fromRow } from './rows';
import { supabase } from './supabase';
import type { AppNotification, WithId } from './types';

interface NotifState {
  banner: WithId<AppNotification> | null;
  unread: number;
  hide: () => void;
}
export const useNotifications = create<NotifState>((set) => ({ banner: null, unread: 0, hide: () => set({ banner: null }) }));

const orderIdOf = (r: Notifications.NotificationResponse) => {
  const c = r.notification.request.content.data as Record<string, unknown> | undefined;
  const remote = (r.notification.request.trigger as { remoteMessage?: { data?: Record<string, unknown> } } | null)?.remoteMessage?.data;
  const id = c?.orderId ?? remote?.orderId;
  return typeof id === 'string' && id ? id : null;
};

/**
 * Listens to the user's notifications (Supabase Realtime) while the app is running: in-app banner
 * when open, phone notification when in the background. When the app is fully closed, the
 * server sends them through FCM (builds with push enabled). Mount once per app.
 */
export function useNotificationFeed() {
  const uid = useAuth((s) => s.user?.id);

  useEffect(() => {
    const open = (r: Notifications.NotificationResponse | null) => {
      const id = r && orderIdOf(r);
      if (id) router.push({ pathname: '/order/[id]', params: { id } } as never);
    };
    // the app was started by tapping a notification
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    void setupNotifications().then(registerPushToken);
    const startedAt = Date.now();
    const seen = new Set<string>();

    const refreshUnread = async () => {
      const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('read', false);
      if (alive) useNotifications.setState({ unread: count ?? 0 });
    };
    const show = (n: WithId<AppNotification>) => {
      if (seen.has(n.id)) return;
      seen.add(n.id);
      if ((n.createdAt?.getTime() ?? Date.now()) < startedAt - 5000) return;
      if (AppState.currentState === 'active') {
        useNotifications.setState({ banner: n });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else if (!pushEnabled) {
        // with push enabled the server's FCM message is shown instead (no duplicates)
        void showPhoneNotification(n.title, n.body, n.orderId ? { orderId: n.orderId } : undefined);
      }
    };

    void refreshUnread();
    const channel = supabase
      .channel(`notifications-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, (p) => {
        if (p.eventType === 'INSERT') show(fromRow<AppNotification>(p.new as Record<string, unknown>));
        void refreshUnread();
      })
      .subscribe();
    const appState = AppState.addEventListener('change', (s) => s === 'active' && void refreshUnread());
    return () => {
      alive = false;
      appState.remove();
      void supabase.removeChannel(channel);
    };
  }, [uid]);
}
