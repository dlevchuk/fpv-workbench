import {test,expect} from '@playwright/test';
import {createDemoCabinet} from '../src/demo';
import {installNativeBridge,type NativeWindow} from './native-bridge';

test('Android compares changed params first, with an explicit full config and read-only originals',async({page},testInfo)=>{
 const key='betaflight-vault:v1';
 const seed=createDemoCabinet();
 const before='# fixture before\nset sample_label = old value\nset stable_label = unchanged value\n';
 const after='# fixture after\nset sample_label = new value\nset stable_label = unchanged value\n';
 seed.drones[0].snapshots=[
  {id:'before-fixture',name:'Fixture before',notes:'',date:'2026-01-01T00:00:00Z',cli:before},
  {id:'after-fixture',name:'Fixture after',notes:'',date:'2026-01-02T00:00:00Z',cli:after},
 ];
 await installNativeBridge(page);
 await page.addInitScript(({key,seed})=>sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:JSON.stringify(seed)})),{key,seed});
 await page.goto('/');
 await page.getByRole('button',{name:/Freestyle 5″/}).filter({has:page.getByText('Freestyle 5″',{exact:true})}).click();
 await page.getByRole('navigation',{name:'Розділи картки'}).getByRole('button',{name:'Конфігурації'}).click();
 await page.getByRole('button',{name:'Імпортувати / порівняти CLI'}).click();
 await page.getByRole('button',{name:'Порівняти',exact:true}).click();

 const compare=page.locator('.android-compare');
 await expect(compare.getByRole('status')).toHaveText('Параметрів зі змінами: 1');
 const rows=compare.getByRole('article');
 await expect(rows).toHaveCount(1);
 await expect(rows.first().locator('code')).toHaveText(['set sample_label = old value','set sample_label = new value']);
 await expect(compare.getByText('Було',{exact:true})).toBeVisible();
 await expect(compare.getByText('Стало',{exact:true})).toBeVisible();
 await testInfo.attach('Android changed-only configuration comparison',{body:await page.screenshot(),contentType:'image/png'});

 await compare.getByRole('button',{name:'Показати весь конфіг'}).click();
 await expect(rows).toHaveCount(2);
 await expect(rows.last().locator('code')).toHaveText(['set stable_label = unchanged value','set stable_label = unchanged value']);
 await compare.getByText('Було · Оригінальний CLI · Fixture before',{exact:true}).click();
 await expect(compare.locator('pre').first()).toBeVisible();
 expect(await compare.locator('pre').first().textContent()).toBe(before);
 await compare.getByRole('button',{name:'Поміняти місцями'}).click();
 await expect(rows.first().locator('code')).toHaveText(['set sample_label = new value','set sample_label = old value']);
 await compare.getByRole('button',{name:'Показати лише зміни'}).click();
 await expect(rows).toHaveCount(1);
 await expect(compare.locator('pre')).toHaveCount(0);
 await compare.getByRole('searchbox',{name:'Пошук параметрів'}).fill('does not exist');
 await expect(rows).toHaveCount(0);
 await expect(compare.getByRole('status')).toHaveText('Параметрів зі змінами: 1');

 const snapshots=await page.evaluate(key=>{
  const documents=JSON.parse(sessionStorage.getItem('mock-native-documents')!);
  return JSON.parse(documents[key]).drones[0].snapshots;
 },key);
 expect(snapshots).toEqual(seed.drones[0].snapshots);

 await page.evaluate(()=>Object.values((window as NativeWindow).nativeState.listeners).forEach(callback=>callback()));
 await page.getByRole('button',{name:'Порівняти',exact:true}).click();
 await expect(rows).toHaveCount(1);
 await expect(compare.getByRole('searchbox',{name:'Пошук параметрів'})).toHaveValue('');
});
