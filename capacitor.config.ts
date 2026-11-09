import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'it.forterra.app',
  appName: 'ForTerra',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
