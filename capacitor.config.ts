import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jp3aviation.squawkking',
  appName: 'Squawk King IA',
  webDir: 'dist/public',
  server: {
    // In production mobile builds, the app runs from local files
    // Remove the 'url' below for app store builds — it's for dev/testing only
    // url: 'http://YOUR_DEV_MACHINE_IP:5000',
    androidScheme: 'https',
  },
  plugins: {
    // SplashScreen config (install @capacitor/splash-screen to enable)
    // SplashScreen: {
    //   launchShowDuration: 2000,
    //   launchAutoHide: true,
    //   backgroundColor: '#000000',
    //   androidSplashResourceName: 'splash',
    //   androidScaleType: 'CENTER_CROP',
    //   showSpinner: false,
    //   splashFullScreen: true,
    //   splashImmersive: true,
    // },
    // StatusBar config (install @capacitor/status-bar to enable)
    // StatusBar: {
    //   style: 'DARK',
    //   backgroundColor: '#000000',
    // },
  },
};

export default config;
