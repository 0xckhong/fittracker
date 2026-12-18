import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Keyboard, KeyboardStyle } from '@capacitor/keyboard';
import { LocalNotifications } from '@capacitor/local-notifications';

const REST_TIMER_NOTIFICATION_ID = 9001;

export const isNativeApp = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const isNativeIos = (): boolean => {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  } catch {
    return false;
  }
};

let initialized = false;

/**
 * Configure native iOS look-and-feel (dark status bar text on paper background,
 * keyboard accessory Done bar, and CSS hook class for WKWebView safe-area tuning).
 * Safe no-op on web browsers and GitHub Pages PWA.
 */
export async function initNativeIos(): Promise<void> {
  if (initialized) return;
  initialized = true;

  if (!isNativeIos()) return;

  try {
    document.documentElement.classList.add('ios-native');
  } catch {}

  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: Style.Light });
  } catch {}

  try {
    await Keyboard.setStyle({ style: KeyboardStyle.Light });
    await Keyboard.setAccessoryBarVisible({ isVisible: true });
  } catch {}
}

export async function hapticSelection(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.selectionChanged();
  } catch {}
}

export async function hapticLight(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {}
}

export async function hapticMedium(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Medium });
  } catch {}
}

export async function hapticSuccess(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {}
}

/**
 * Schedule an iOS local notification when the workout rest timer completes
 * so locking the phone between sets still alerts the user.
 */
export async function scheduleRestNotification(
  seconds: number,
  contextLabel?: string
): Promise<boolean> {
  if (!isNativeApp() || seconds <= 0) return false;
  try {
    const perm = await LocalNotifications.checkPermissions();
    let granted = perm.display === 'granted';
    if (!granted) {
      const req = await LocalNotifications.requestPermissions();
      granted = req.display === 'granted';
    }
    if (!granted) return false;

    await LocalNotifications.cancel({
      notifications: [{ id: REST_TIMER_NOTIFICATION_ID }],
    }).catch(() => {});

    const fireAt = new Date(Date.now() + Math.round(seconds * 1000));
    await LocalNotifications.schedule({
      notifications: [
        {
          id: REST_TIMER_NOTIFICATION_ID,
          title: '組間休息結束',
          body: contextLabel ? `準備下一組：${contextLabel}` : '休息完畢，準備開始下一組！',
          schedule: { at: fireAt, allowWhileIdle: true },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelRestNotification(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: REST_TIMER_NOTIFICATION_ID }],
    });
  } catch {}
}

/** Subtle chime in foreground when rest timer hits 00:00 (works on both iOS WebView & PWA) */
export function playRestCompleteChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.3);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {}
}
