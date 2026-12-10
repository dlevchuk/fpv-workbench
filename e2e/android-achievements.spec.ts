import {expect,test} from '@playwright/test';
import {emptyCabinet,newDrone,storageKey} from '../src/inventory-store';
import {installNativeBridge,type NativeWindow} from './native-bridge';

test.beforeEach(async({page})=>{await installNativeBridge(page);});

test('Android shows achievements only in Settings and filters historic progress',async({page},testInfo)=>{
 const cabinet=emptyCabinet();
 cabinet.drones=[{...newDrone(),name:'Journal fixture',flights:[{
  id:'journal-flight',date:'2026-12-10',durationSeconds:60,createdAt:'2026-12-10T12:00:00.000Z',notes:'',
  reflection:{wentWell:'Stayed focused',nextTime:'Keep a shorter log'},
 }]}];
 await page.addInitScript(({key,data})=>sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:JSON.stringify(data)})),{key:storageKey,data:cabinet});
 await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Навігація Android'});
 await expect(page.getByRole('button',{name:/^Відзнаки/})).toHaveCount(0);
 await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
 await page.getByRole('button',{name:/^Відзнаки/}).click();
 const collection=page.getByRole('region',{name:'Колекція відзнак'});
 await expect(collection.getByText('3 із 10 отримано')).toBeVisible();
 await expect(collection.getByText('Перший борт')).toBeVisible();
 await expect(collection.getByRole('listitem')).toHaveCount(10);
 await collection.getByRole('button',{name:'Льотний журнал',exact:true}).click();
 await expect(collection.getByText('Перший борт')).toHaveCount(0);
 await expect(collection.getByText('Перший виліт')).toBeVisible();
 await expect(collection.getByRole('region',{name:'Отримані'}).getByText('Не просто політав')).toBeVisible();
 await expect(collection.getByRole('region',{name:'У плані'})).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=> (window as NativeWindow).nativeState.storageWrites)).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const screenshot=testInfo.outputPath('android-achievements.png');
 await page.screenshot({path:screenshot});
 await testInfo.attach('Android achievements',{path:screenshot,contentType:'image/png'});
 await page.getByRole('button',{name:'Назад',exact:true}).click();
 await expect(page.getByRole('button',{name:/^Відзнаки/})).toBeVisible();
});

test('Android awards persisted badges only after ZIP operations succeed',async({page})=>{
 await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Навігація Android'});
 await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
 await page.getByRole('button',{name:'Дані та резервні копії',exact:true}).click();
 const stored=()=>page.evaluate(key=>{
  const raw=JSON.parse(sessionStorage.getItem('mock-native-documents')??'{}')[key];
  return raw?JSON.parse(raw).profile.achievementUnlocks??[]:[];
 },storageKey);
 await page.evaluate(()=>(window as NativeWindow).nativeState.cancelFile=true);
 await page.getByRole('button',{name:'Створити ZIP-копію',exact:true}).click();
 await expect(page.getByRole('button',{name:'Створити ZIP-копію',exact:true})).toBeEnabled();
 expect(await stored()).toEqual([]);
 await page.evaluate(()=>(window as NativeWindow).nativeState.cancelFile=false);
 await page.getByRole('button',{name:'Створити ZIP-копію',exact:true}).click();
 await expect.poll(stored).toEqual(['backup-exported']);
 await expect(page.getByRole('status').filter({hasText:'Нова відзнака'})).toBeVisible();
 await page.getByRole('button',{name:'Закрити',exact:true}).click();
 await page.evaluate(()=>{
  const state=(window as NativeWindow).nativeState;
  state.files.archive=state.exports[0].base64!;
 });
 await page.getByRole('button',{name:'Відновити з файлу',exact:true}).click();
 const preview=page.getByRole('region',{name:'Перегляд резервної копії'});
 await expect(preview).toBeVisible();
 await expect.poll(stored).toEqual(['backup-exported','backup-verified']);
 await preview.getByRole('button',{name:'Підтвердити відновлення',exact:true}).click();
 await page.getByRole('dialog',{name:'Підтвердити відновлення'}).getByRole('button',{name:'Підтвердити відновлення',exact:true}).click();
 await expect.poll(async()=>[...await stored()].sort()).toEqual(['backup-exported','backup-restored','backup-verified']);
 await nav.getByRole('button',{name:'Налаштування',exact:true}).click();
 await page.getByRole('button',{name:/^Відзнаки/}).click();
 const collection=page.getByRole('region',{name:'Колекція відзнак'});
 await collection.getByRole('button',{name:'Бекапи',exact:true}).click();
 await expect(collection.getByRole('region',{name:'Отримані'}).getByRole('listitem')).toHaveCount(3);
});
