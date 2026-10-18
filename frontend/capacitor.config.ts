import type { CapacitorConfig } from '@capacitor/cli';

// iOS wrapper loads the live Squawk King V2.0 web app (Next.js on Railway).
// Safe-area handling lives in V2 (viewport-fit=cover + env(safe-area-inset-*)).
const LIVE_URL = process.env.SQUAWK_APP_URL || 'https://web-production-5a733.up.railway.app';
const origin = new URL(LIVE_URL);
if (origin.protocol !== 'https:' || origin.origin !== LIVE_URL || (origin.port && origin.port !== '443')) throw new Error('SQUAWK_APP_URL must be an HTTPS origin');

const config: CapacitorConfig = {
  appId: 'com.jp3aviation.squawkking',
  appName: 'Squawk King IA',
  appendUserAgent: 'SquawkKingIOS/2',
  webDir: 'build',
  backgroundColor: '#0c1013',
  server: {
    url: LIVE_URL,
    cleartext: false,
    allowNavigation: [origin.hostname],
  },
  // 'never' = WKWebView fills the screen and exposes real env(safe-area-inset-*)
  // values to CSS; V2's layout pads itself below the status bar.
  ios: { contentInset: 'never', backgroundColor: '#0c1013' },
  // CapacitorHttp intentionally off: V2 is same-origin (no CORS) and uses
  // cookie-based JWT auth, which must stay in the WKWebView cookie jar.
};

export default config;
