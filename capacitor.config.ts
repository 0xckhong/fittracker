import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.chunq.fittracker',
  appName: 'FitTracker',
  webDir: 'dist',
  backgroundColor: '#F5F5F1',
  ios: {
    contentInset: 'never',
    preferredContentMode: 'mobile',
    backgroundColor: '#F5F5F1',
    scrollEnabled: true,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'LIGHT',
      backgroundColor: '#F5F5F1',
    },
    Keyboard: {
      style: 'LIGHT' as any,
      resize: 'native' as any,
      autoBackdropColor: 'auto',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#171717',
    },
  },
};

export default config;
