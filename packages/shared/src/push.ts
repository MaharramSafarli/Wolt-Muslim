import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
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

/** Shows a phone notification right away (used while the app runs in the background). */
export async function showPhoneNotification(title: string, body: string, data?: Record<string, unknown>) {
  try {
    await Notifications.scheduleNotificationAsync({ content: { title, body, data, sound: 'default' }, trigger: { channelId: 'orders' } as Notifications.NotificationTriggerInput });
  } catch {}
}
