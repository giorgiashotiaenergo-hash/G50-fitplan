import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ge.g50fitplan.app',
  appName: 'G50 fitplan',
  webDir: 'dist',
  server: {
    url: 'https://g50-fitplan.vercel.app',
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#020617',
  },
};

export default config;
