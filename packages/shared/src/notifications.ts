import * as Haptics from 'expo-haptics';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useEffect } from 'react';
import { create } from 'zustand';
import { useAuth } from './auth';
import { db } from './firebase';
import { registerPush } from './push';
import type { AppNotification, WithId } from './types';

interface NotifState {
  banner: WithId<AppNotification> | null;
  unread: number;
  hide: () => void;
}
export const useNotifications = create<NotifState>((set) => ({ banner: null, unread: 0, hide: () => set({ banner: null }) }));

/** Listens to the user's notifications: unread badge + banner for new ones. Mount once per app. */
export function useNotificationFeed() {
  const uid = useAuth((s) => s.user?.id);
  useEffect(() => {
    if (!uid) return;
    registerPush(uid);
    const startedAt = Date.now();
    const seen = new Set<string>();
    const unsubUnread = onSnapshot(query(collection(db, `users/${uid}/notifications`), where('read', '==', false), limit(99)), (s) =>
      useNotifications.setState({ unread: s.size }),
    );
    const unsubLatest = onSnapshot(query(collection(db, `users/${uid}/notifications`), orderBy('createdAt', 'desc'), limit(5)), (s) => {
      for (const d of s.docs) {
        const n = d.data({ serverTimestamps: 'estimate' }) as AppNotification;
        const at = n.createdAt?.toMillis() ?? Date.now();
        if (at >= startedAt - 2000 && !seen.has(d.id)) {
          seen.add(d.id);
          useNotifications.setState({ banner: { id: d.id, ...n } });
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          break;
        }
        seen.add(d.id);
      }
    });
    return () => {
      unsubUnread();
      unsubLatest();
    };
  }, [uid]);
}
