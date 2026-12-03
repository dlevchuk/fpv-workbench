import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dlevchuk.fpvworkbench',
  appName: 'FPV Workbench',
  webDir: 'dist-android',
  plugins: { SystemBars: { style: 'DARK', insetsHandling: 'css' } },
};

export default config;
