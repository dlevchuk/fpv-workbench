import {defineConfig} from 'vite';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const appVersion=JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version;
export default defineConfig(({mode})=>({
  define:{__APP_VERSION__:JSON.stringify(appVersion),__RELEASE_NOTES__:JSON.stringify(readFileSync(new URL('./docs/releases/v'+appVersion+'.md',import.meta.url),'utf8'))},
  resolve:{alias:mode==='android'?[{find:'./demo',replacement:fileURLToPath(new URL('./src/demo-empty.ts',import.meta.url))}]:[]},
}));
