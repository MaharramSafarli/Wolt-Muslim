import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { doc, updateDoc } from 'firebase/firestore';
import { Platform } from 'react-native';
import { db } from './firebase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false, // while the app is open we show our own in-app banner
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/**
 * Registers this phone for push notifications and saves the token on the user profile.
 * Release builds use Firebase Cloud Messaging directly; Expo Go uses Expo's push service.
 */
export async function registerPush(uid: string) {
  if (!Device.isDevice) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Sifarişlər',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 200, 300],
        sound: 'default',
      });
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;
    const inExpoGo = Constants.executionEnvironment === 'storeClient';
    const token = inExpoGo
      ? (await Notifications.getExpoPushTokenAsync()).data
      : (await Notifications.getDevicePushTokenAsync()).data;
    if (typeof token === 'string') await updateDoc(doc(db, 'users', uid), { pushToken: token });
  } catch (e) {
    console.log('Push registration skipped:', (e as Error).message);
  }
}
