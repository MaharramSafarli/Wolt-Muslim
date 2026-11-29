import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { extra } from './config';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  // While the app is open the in-app banner is shown instead of a system notification.
  handleNotification: async () => {
    const background = AppState.currentState !== 'active';
    return { shouldShowBanner: background, shouldShowList: true, shouldPlaySound: background, shouldSetBadge: false };
  },
});

let ready = false;

/** Asks for notification permission and creates the Android "orders" channel. */
export async function setupNotifications() {
  if (ready || !Device.isDevice) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Sifarişlər',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 200, 300],
        sound: 'default',
      });
    }
    await Notifications.requestPermissionsAsync();
    ready = true;
  } catch (e) {
    console.log('notifications unavailable', (e as Error).message);
  }
}

/** Push (FCM) works only in builds made with google-services.json (see README). */
export const pushEnabled = !!extra.pushEnabled;

/**
 * Saves this phone's FCM token on the server, so notifications arrive even when the app is
 * fully closed (sent by the `push` Edge Function).
 */
export async function registerPushToken() {
  if (!pushEnabled || !Device.isDevice) return;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    const t = await Notifications.getDevicePushTokenAsync();
    if (typeof t.data === 'string') await supabase.rpc('register_push_token', { p_token: t.data });
  } catch (e) {
    console.log('push token unavailable', (e as Error).message);
  }
}

export async function clearPushToken() {
  if (pushEnabled) await supabase.rpc('clear_push_token');
}

/** Shows a phone notification right away (used while the app runs in the background). */
export async function showPhoneNotification(title: string, body: string, data?: Record<string, unknown>) {
  try {
    await Notifications.scheduleNotificationAsync({ content: { title, body, data, sound: 'default' }, trigger: { channelId: 'orders' } as Notifications.NotificationTriggerInput });
  } catch {}
}
