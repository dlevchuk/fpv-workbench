import {test,expect} from '@playwright/test';
import {createDemoCabinet} from '../src/demo';
import {installNativeBridge,type NativeWindow} from './native-bridge';

test('USB previews a full dump once, then compares a saved diff with it',async({page})=>{
 const key='betaflight-vault:v1', seed=createDemoCabinet();
 seed.drones[0].snapshots=[];
 await installNativeBridge(page);
 await page.addInitScript(({key,seed})=>sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:JSON.stringify(seed)})),{key,seed});
 await page.goto('/');
 await page.getByRole('button',{name:/Freestyle 5″/}).filter({has:page.getByText('Freestyle 5″',{exact:true})}).click();
 await page.getByRole('navigation',{name:'Розділи картки'}).getByRole('button',{name:'Конфігурації'}).click();
 await page.getByRole('button',{name:'Імпортувати / порівняти CLI'}).click();
 await expect(page.getByText('Повного дампа ще немає')).toBeVisible();
 const begin=async()=>{
  await page.getByRole('button',{name:'Зчитати через USB',exact:true}).click();
  await page.getByRole('button',{name:'Зчитати',exact:true}).click();
 };
 const saved=()=>page.evaluate(key=>JSON.parse(JSON.parse(sessionStorage.getItem('mock-native-documents')!)[key]).drones[0].snapshots,key);
 await page.evaluate(()=>(window as NativeWindow).nativeState.usbFailure=true);
 await begin();
 await expect(page.getByRole('alert')).toContainText('Не вдалося отримати повний результат');
 expect(await saved()).toEqual([]);
 await page.evaluate(()=>(window as NativeWindow).nativeState.usbFailure=false);
 await begin();
 await expect(page.getByRole('heading',{name:'Перегляд конфігурації'})).toBeVisible();
 expect(await saved()).toEqual([]);
 await page.getByRole('button',{name:'Зберегти',exact:true}).click();
 await expect(page.getByText('Повний дамп уже в історії')).toBeVisible();
 await begin();
 await page.getByRole('button',{name:'Зберегти',exact:true}).click();
 await page.getByRole('button',{name:/diff all.*Betaflight/}).click();
 await expect(page.locator('.android-compare').getByRole('status')).toHaveText('Параметрів зі змінами: 1');
 await expect(page.locator('.android-cli-change').locator('code')).toHaveText(['set craft_name = Original','set craft_name = Updated']);
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.usbKinds)).toEqual(['dump','dump','diff']);
});
