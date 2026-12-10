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

test('a manually imported or previously saved dump can be confirmed without rewriting CLI',async({page})=>{
 const key='betaflight-vault:v1',seed=createDemoCabinet();
 const raw='# version\n# Betaflight / TEST (TEST) 4.5.0\nset craft_name = Local fixture\nsave\n';
 seed.drones[0].snapshots=[{id:'legacy',name:'Local config',notes:'',cli:raw,date:'2026-01-01T00:00:00Z'}];
 await installNativeBridge(page);
 await page.addInitScript(({key,seed})=>{
  if(!sessionStorage.getItem('mock-native-documents'))sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:JSON.stringify(seed)}));
 },{key,seed});
 await page.setViewportSize({width:360,height:800});
 await page.goto('/');
 await page.getByRole('button',{name:/Freestyle 5″/}).filter({has:page.getByText('Freestyle 5″',{exact:true})}).click();
 await page.getByRole('navigation',{name:'Розділи картки'}).getByRole('button',{name:'Конфігурації'}).click();
 await page.getByRole('button',{name:'Імпортувати / порівняти CLI'}).click();
 await expect(page.getByText('Повний дамп не підтверджено')).toBeVisible();
 const actions=await page.locator('.android-config-actions > button').evaluateAll(elements=>elements.map(el=>{
  const {x,y,width,height}=el.getBoundingClientRect();
  return {x,y,width,height};
 }));
 expect(actions).toHaveLength(3);
 for(let i=1;i<actions.length;i++){
  expect(actions[i].x).toBeCloseTo(actions[0].x,0);
  expect(actions[i].width).toBeCloseTo(actions[0].width,0);
  expect(actions[i].y-actions[i-1].y-actions[i-1].height).toBeGreaterThanOrEqual(8);
 }
 await page.getByRole('button',{name:/Local config.*Betaflight/}).click();
 const markAsFull=async()=>{
  await page.getByRole('button',{name:'Тип конфігурації',exact:true}).click();
  await page.getByRole('dialog',{name:'Тип конфігурації',exact:true}).getByRole('button',{name:'Повний дамп',exact:true}).click();
 };
 await markAsFull();
 await expect(page.getByRole('button',{name:'Тип конфігурації',exact:true})).toHaveAccessibleDescription('Повний дамп');
 await page.getByRole('button',{name:'Назад',exact:true}).click();
 await expect(page.getByText('Повний дамп уже в історії')).toBeVisible();
 await expect(page.getByText('Наступне зчитування: тільки diff all')).toBeVisible();
 await page.getByRole('button',{name:'+ Конфіг',exact:true}).click();
 const form=page.getByRole('form',{name:'Новий конфіг',exact:true});
 await form.getByLabel('Назва',{exact:true}).fill('Manual copy');
 await form.getByLabel('Вставити CLI',{exact:true}).fill(raw);
 await form.getByRole('button',{name:'Переглянути',exact:true}).click();
 await markAsFull();
 await form.getByRole('button',{name:'Зберегти',exact:true}).click();
 await expect(page.getByRole('button',{name:/Manual copy.*dump all/})).toBeVisible();
 const copies=await page.evaluate(key=>JSON.parse(JSON.parse(sessionStorage.getItem('mock-native-documents')!)[key]).drones[0].snapshots,key);
 expect(copies.map(({captureKind,cli}:{captureKind:string;cli:string})=>[captureKind,cli])).toEqual([['dump',raw],['dump',raw]]);
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.usbKinds)).toEqual([]);
});
