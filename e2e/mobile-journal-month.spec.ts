import {expect,test} from '@playwright/test';
import {emptyCabinet,newDrone,storageKey} from '../src/inventory-store';
import {installNativeBridge,type NativeWindow} from './native-bridge';

test.use({timezoneId:'Europe/Kyiv'});
for(const platform of ['Android','iOS'] as const)test(platform+' journal keeps monthly summaries separate and independent of the list period',async({page})=>{
 await page.clock.setFixedTime(Date.UTC(2026,11,30,22,5)); // Dec 31 in Kyiv, still Dec 30 UTC.
 const flight=(id:string,date:string,durationSeconds:number)=>({id,date,durationSeconds,notes:'',createdAt:date+'T08:00:00Z'});
 const session=(id:string,date:string,durationSeconds:number)=>({id,simulator:'Liftoff',date,durationSeconds,notes:''});
 const cabinet=emptyCabinet();
 cabinet.drones=[{...newDrone(), name:'Fixture',flights:[
  flight('previous','2026-11-30',600),flight('earlier','2026-12-01',180),
  flight('today','2026-12-31',120),flight('future','2027-01-01',240),
 ]}];
 cabinet.profile.priorSimulatorTimes=[{simulator:'Liftoff',durationSeconds:7200}];
 cabinet.profile.simulatorSessions=[session('s-old','2026-11-30',900),session('s-current','2026-12-31',60)];
 if(platform==='Android')await installNativeBridge(page);
 await page.addInitScript(({platform,key,raw})=>{
  if(platform==='Android')sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:raw}));
  else {
   Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}});
   localStorage.setItem(key,raw);
  }
 },{platform,key:storageKey,raw:JSON.stringify(cabinet)});
 await page.setViewportSize({width:320,height:550});
 await page.goto('/');
 await page.getByRole('button',{name:'Льотний журнал',exact:true}).click();
 const summary=page.getByRole('region',{name:'Цього місяця',exact:true});
 await expect(summary).toContainText('Записів цього місяця: 2');
 await expect(summary.locator('strong')).toHaveText('5 хв');
 await expect(summary.getByRole('listitem')).toHaveCount(31);
 await expect(summary.getByRole('listitem').last()).toHaveAccessibleName('31 грудня: 2 хв');
 await expect(page.getByText('Записи за період: 1')).toBeVisible();
 await page.getByRole('button',{name:'Період',exact:true}).click();
 await page.getByRole('dialog',{name:'Період',exact:true}).getByRole('button',{name:'Усі',exact:true}).click();
 await expect(page.getByText('Записи за період: 4')).toBeVisible();
 await expect(summary.locator('strong')).toHaveText('5 хв');
 await page.getByRole('button',{name:'Симулятор',exact:true}).click();
 await expect(summary).toContainText('Записів цього місяця: 1');
 await expect(summary.locator('strong')).toHaveText('1 хв');
 await expect(summary.locator('li[data-active=true]')).toHaveCount(1);
 await expect(summary.getByRole('listitem').last()).toHaveAccessibleName('31 грудня: 1 хв');
 await expect(page.locator('.android-flight-summary strong')).toHaveText('2 год 16 хв');
 if(platform==='Android')expect(await page.evaluate(()=>(window as NativeWindow).nativeState.storageWrites)).toBe(0);
});
