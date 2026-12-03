import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';

export default defineConfig(({mode})=>({
  resolve:{alias:mode==='android'?[{find:'./demo',replacement:fileURLToPath(new URL('./src/demo-empty.ts',import.meta.url))}]:[]},
}));
