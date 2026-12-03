import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dlevchuk.fpvworkbench',
  appName: 'FPV Workbench',
  webDir: 'dist',
  plugins: { SystemBars: { style: 'DARK', insetsHandling: 'native' } },
};

export default config;
