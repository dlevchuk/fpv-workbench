import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dlevchuk.fpvworkbench',
  appName: 'Quadlog',
  webDir: 'dist-android',
  ios: { backgroundColor: '#181B28' },
  plugins: { SystemBars: { style: 'DARK', insetsHandling: 'css' } },
};

export default config;
