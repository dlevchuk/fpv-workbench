import {expect,test} from '@playwright/test';
import {emptyCabinet,newDrone,storageKey} from '../src/inventory-store';
import {installNativeBridge} from './native-bridge';

test('Android board history filters local records and adds only real status transitions',async({page},testInfo)=>{
 await installNativeBridge(page);
 await page.setViewportSize({width:360,height:800});
 const drone={...newDrone(),name:'History fixture',model:'Fixture board'};
 drone.flights=[{id:'flight',date:'2026-12-01',durationSeconds:90,notes:'Log fixture',createdAt:'2026-12-03T12:00:00Z'}];
 drone.noteCommits=[{id:'note',title:'Photo reference',body:'Old note',author:'Fixture',createdAt:null}];
 drone.snapshots=[{id:'snapshot',name:'Saved copy',notes:'Not in history',cli:'synthetic snapshot content',date:'2026-12-02T12:00:00Z',verified:true}];
 await page.addInitScript(({key,data})=>{
  if(!sessionStorage.getItem('mock-native-documents'))sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:JSON.stringify(data)}));
 },{key:storageKey,data:{...emptyCabinet(),drones:[drone]}});
 await page.goto('/');
 await page.getByRole('button',{name:/^History fixture Fixture board/}).click();
 const tabs=page.getByRole('navigation',{name:'Розділи картки'});
 await tabs.getByRole('button',{name:'Історія',exact:true}).click();
 const history=page.getByRole('region',{name:'Історія борта'});
 await expect(history.getByRole('listitem')).toHaveCount(3);
 await expect(history.getByText('Saved copy',{exact:true})).toBeVisible();
 await expect(history.getByText('Дата невідома',{exact:true})).toBeVisible();
 await expect(history.getByText('synthetic snapshot content')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Записати політ',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Додати конфіг',exact:true})).toHaveCount(0);
 const layout=await tabs.evaluate(row=>{
  const rect=row.getBoundingClientRect(),chosen=row.querySelector('[aria-current="page"]')!.getBoundingClientRect();
  return {scrolling:row.scrollWidth>row.clientWidth,visible:chosen.left>=rect.left-1&&chosen.right<=rect.right+1,
   singleLine:new Set([...row.children].map(button=>button.getBoundingClientRect().top)).size===1};
 });
 expect(layout).toEqual({scrolling:true,visible:true,singleLine:true});
 const filter=history.getByRole('button',{name:/^Тип: /});
 const dialog=page.getByRole('dialog',{name:'Фільтр історії'});
 const pick=async(label:string)=>{
  await filter.click();
  await dialog.getByRole('button',{name:label,exact:true}).click();
  await expect(filter).toHaveText('Тип: '+label);
 };
 await expect(filter).toHaveText('Тип: Усі');
 await expect(history.getByRole('button')).toHaveCount(1);
 await pick('Польоти');
 await expect(history.getByRole('listitem')).toHaveCount(1);
 await expect(history.getByText('Log fixture')).toBeVisible();
 await filter.click();
 await expect(dialog.getByRole('button',{name:'Польоти',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(filter).toBeFocused();
 await expect(filter).toHaveText('Тип: Польоти');
 await pick('Статуси');
 await expect(history.getByText('У цій категорії записів немає.')).toBeVisible();
 const dimensions=async(group:typeof filter)=>group.getByRole('button').evaluateAll(buttons=>buttons.map(button=>{
  const {x,y,width,height}=button.getBoundingClientRect();return {x,y,width,height};
 }));
 await page.getByRole('button',{name:'Додаткові дії'}).click();
 const menu=page.getByRole('group',{name:'Додаткові дії'});
 const menuBoxes=await dimensions(menu);
 expect(menuBoxes).toHaveLength(3);
 for(const box of menuBoxes){
  expect(box.x).toBeCloseTo(menuBoxes[0].x,0);
  expect(box.width).toBeCloseTo(menuBoxes[0].width,0);
  expect(Math.abs(box.height-menuBoxes[0].height)).toBeLessThanOrEqual(1);
 }
 await page.getByRole('button',{name:'Додати в архів',exact:true}).click();
 await expect(history.getByRole('listitem')).toHaveCount(1);
 await expect(history.getByText('Зі статусу «На обслуговуванні» на «В архіві»')).toBeVisible();
 await pick('Усі');
 await expect(history.getByRole('listitem')).toHaveCount(4);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const screenshot=testInfo.outputPath('android-board-history.png');
 await page.screenshot({path:screenshot});
 await testInfo.attach('Android board history',{path:screenshot,contentType:'image/png'});
 await tabs.getByRole('button',{name:'Огляд',exact:true}).click();
 await expect(history).toHaveCount(0);
 await tabs.getByRole('button',{name:'Конфігурації',exact:true}).click();
 await expect(page.getByRole('button',{name:'Додати конфіг',exact:true})).toBeVisible();
});
