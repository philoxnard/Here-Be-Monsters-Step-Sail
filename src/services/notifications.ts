import { AppState, Platform } from 'react-native';

// Lazy-load expo-notifications only on mobile (it has no web support)
const Notifications = Platform.OS !== 'web'
  ? require('expo-notifications') as typeof import('expo-notifications')
  : null;

// Configure foreground notification display (mobile only)
if (Notifications) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

let webPermissionGranted = false;
let lastNotificationId: string | null = null;

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') {
      webPermissionGranted = true;
      return true;
    }
    const result = await Notification.requestPermission();
    webPermissionGranted = result === 'granted';
    return webPermissionGranted;
  }

  if (!Notifications) return false;

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

function isAppInForeground(): boolean {
  if (Platform.OS === 'web') {
    return typeof document !== 'undefined' && !document.hidden;
  }
  return AppState.currentState === 'active';
}

export async function sendLocalNotification(title: string, body: string) {
  // Skip notifications when the user is actively looking at the app
  if (isAppInForeground()) {
    return;
  }

  if (Platform.OS === 'web') {
    if (!webPermissionGranted || !('Notification' in window)) {
      console.log(`[Notification] ${title}: ${body}`);
      return;
    }
    new Notification(title, { body, icon: '🏴‍☠️' });
    return;
  }

  if (!Notifications) return;

  // Dismiss previous notification (one-at-a-time)
  if (lastNotificationId) {
    await Notifications.dismissNotificationAsync(lastNotificationId).catch(() => {});
    lastNotificationId = null;
  }

  lastNotificationId = await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: null, // fire immediately
  });
}
