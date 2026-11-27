import type { CapacitorConfig } from '@capacitor/cli';

// Squawk King IA V3: by default the iOS app ships the bundled V3 React build
// (webDir) which talks to the V3 FastAPI backend (REACT_APP_BACKEND_URL).
// Set SQUAWK_APP_URL only to deliberately load a remote HTTPS origin instead.
const REMOTE_URL = (process.env.SQUAWK_APP_URL || '').trim();
let server: CapacitorConfig['server'] | undefined;
if (REMOTE_URL) {
  const origin = new URL(REMOTE_URL);
  if (origin.protocol !== 'https:' || origin.origin !== REMOTE_URL || (origin.port && origin.port !== '443')) throw new Error('SQUAWK_APP_URL must be an HTTPS origin');
  server = { url: REMOTE_URL, cleartext: false, allowNavigation: [origin.hostname] };
}

const config: CapacitorConfig = {
  appId: 'com.jp3aviation.squawkking',
  appName: 'Squawk King IA',
  appendUserAgent: 'SquawkKingIOS/3',
  webDir: 'build',
  backgroundColor: '#0c1013',
  ...(server ? { server } : {}),
  ios: { contentInset: 'never', backgroundColor: '#0c1013' },
  // CapacitorHttp stays off so fetch() streaming (SSE chat) works; the backend
  // must allow origin capacitor://localhost via CORS (see backend/server.py).
};

export default config;
