import type { CapacitorConfig } from '@capacitor/cli';
/** App de iPhone: la misma web, dentro de Capacitor. Nadie abre Xcode: compila GitHub. */
const config: CapacitorConfig = {
  appId: 'com.juanradomenech.tudons',
  appName: 'Tudons',
  webDir: 'dist-app',
  backgroundColor: '#000000',
  ios: { contentInset: 'never', backgroundColor: '#000000' },
  plugins: {
    SplashScreen: { launchShowDuration: 400, backgroundColor: '#000000', showSpinner: false, launchAutoHide: true },
    FirebaseAuthentication: { skipNativeAuth: true, providers: ['apple.com', 'google.com', 'phone'] },
    LocalNotifications: { presentationOptions: ['sound', 'banner', 'list'] },
  },
  experimental: { ios: { spm: { swiftToolsVersion: '6.1', packageTraits: { '@capacitor-firebase/authentication': ['Google'] } } } },
};
export default config;
