import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Capacitor 8.6 wrapper · Android / iOS. Build: `npm run build && npx cap sync && npx cap open android`.
 * The web bundle in dist/ is identical to the PWA; the native layer only adds the HbcNative plugin (ESC/POS Bluetooth,
 * cash drawer, hardware scanner intents, haptics) and a WebView that allows file/camera access.
 */
const config: CapacitorConfig = {
  appId: 'pk.haseebautos.erp',
  appName: 'Haseeb Autos ERP',
  webDir: 'dist',
  server: { androidScheme: 'https', allowNavigation: [] },
  android: { allowMixedContent: false, backgroundColor: '#0b1120', webContentsDebuggingEnabled: false },
  ios: { contentInset: 'automatic', backgroundColor: '#0b1120' },
  plugins: { SplashScreen: { launchShowDuration: 600, backgroundColor: '#0b1120' }, Keyboard: { resize: 'body' } },
}
export default config
