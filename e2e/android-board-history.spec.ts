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
 const filters=history.getByRole('group',{name:'Фільтр історії'});
 const dimensions=async(group:typeof filters)=>group.getByRole('button').evaluateAll(buttons=>buttons.map(button=>{
  const {x,y,width,height}=button.getBoundingClientRect();return {x,y,width,height};
 }));
 const filterBoxes=await dimensions(filters);
 expect(filterBoxes).toHaveLength(5);
 for(const box of filterBoxes){
  expect(box.width).toBeCloseTo(filterBoxes[0].width,0);
  expect(box.height).toBeCloseTo(filterBoxes[0].height,0);
 }
 const center=({x,width}:{x:number;width:number})=>x+width/2;
 const groups=Map.groupBy(filterBoxes,box=>box.y);
 for(const row of groups.values())expect((center(row[0])+center(row[row.length-1]))/2).toBeCloseTo(center((await filters.boundingBox())!),0);
 await filters.getByRole('button',{name:'Польоти',exact:true}).click();
 await expect(history.getByRole('listitem')).toHaveCount(1);
 await expect(history.getByText('Log fixture')).toBeVisible();
 await filters.getByRole('button',{name:'Статуси',exact:true}).click();
 await expect(history.getByText('У цій категорії записів немає.')).toBeVisible();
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
 await filters.getByRole('button',{name:'Усі',exact:true}).click();
 await expect(history.getByRole('listitem')).toHaveCount(4);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const screenshot=testInfo.outputPath('android-board-history.png');
 await page.screenshot({path:screenshot});
 await testInfo.attach('Android board history',{path:screenshot,contentType:'image/png'});
 await tabs.getByRole('button',{name:'Огляд',exact:true}).click();
 await expect(history).toHaveCount(0);
});
