import {test,expect} from '@playwright/test';
import {createDemoCabinet} from '../src/demo';
import {installNativeBridge,type NativeWindow} from './native-bridge';
const key='betaflight-vault:v1';
const seed=createDemoCabinet();
test.beforeEach(async({page})=>{await installNativeBridge(page);});
test('native committed data persists and a failed flight write retains the draft',async({page})=>{
 await page.addInitScript(({key,seed})=>{if(!sessionStorage.getItem('mock-native-documents'))sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:JSON.stringify(seed)}));},{key,seed});
 await page.goto('/');
 await page.getByRole('button',{name:'Додати політ для Freestyle 5″',exact:true}).click();
 await page.getByRole('spinbutton',{name:'Хвилини',exact:true}).fill('4');
 await page.evaluate(()=>(window as NativeWindow).nativeState.failWrite=true);
 await page.getByRole('button',{name:'Зберегти',exact:true}).click();
 await expect(page.getByRole('form',{name:'Запис польоту'}).getByRole('alert')).toContainText('Не вдалося зберегти політ.');
 await expect(page.getByRole('spinbutton',{name:'Хвилини',exact:true})).toHaveValue('4');
 await page.evaluate(()=>(window as NativeWindow).nativeState.failWrite=false);
 await page.getByRole('button',{name:'Зберегти',exact:true}).click();
 await expect(page.getByRole('form',{name:'Запис польоту'})).toBeHidden();
 await page.reload();
 const stored=await page.evaluate(key=>JSON.parse(JSON.parse(sessionStorage.getItem('mock-native-documents')!)[key]),key);
 expect(stored.drones[0].flights.at(-1).durationSeconds).toBe(240);
});
test('clean Android startup ignores legacy browser data and demo links',async({page})=>{
 await page.addInitScript(({key,seed})=>localStorage.setItem(key,JSON.stringify(seed)),{key,seed});
 await page.goto('/?demo=1');
 await expect(page.getByRole('heading',{name:'Дрони',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Додати політ для Freestyle 5″',exact:true})).toHaveCount(0);
 await expect(page.locator('.demo-toggle,.demo-banner')).toHaveCount(0);
});
test('catalog creates a drone only after confirmation',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Додати дрон',exact:true}).click();
 await page.getByRole('button',{name:'З каталогу',exact:true}).click();
 await page.getByRole('button',{name:/Air75 BETAFPV/}).click();
 await expect(page.getByLabel('Назва дрона',{exact:true})).toHaveValue('Air75');
 expect(await page.evaluate(()=>sessionStorage.getItem('mock-native-documents'))).toBeNull();
 await page.getByRole('button',{name:'Створити дрон',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Air75',exact:true})).toBeVisible();
});
