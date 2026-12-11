import {expect,test} from '@playwright/test';
import {emptyCabinet,newDrone,storageKey} from '../src/inventory-store';
import {installNativeBridge} from './native-bridge';

for(const platform of ['Android','iOS'] as const)test(`${platform} Overview badge and localized flight stats stay compact`,async({page})=>{
 if(platform==='Android')await installNativeBridge(page);
 else await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}}));
 const sample=Array.from({length:8},(_,i)=>({
  id:'overview-flight-'+i,date:'2026-12-01',durationSeconds:630,notes:'',createdAt:'2026-12-01T12:00:00Z',
 }));
 const seed={...emptyCabinet(),drones:[
  {...newDrone(),name:'Summary many',status:'ready',flights:sample},
  {...newDrone(),name:'Summary one',status:'maintenance',flights:sample.slice(0,1)},
  {...newDrone(),name:'Summary few',status:'ready',flights:sample.slice(0,2)},
  {...newDrone(),name:'Summary empty',status:'ready',flights:[]},
 ]};
 await page.addInitScript(({key,seed,platform})=>{
  if(platform==='Android')sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:JSON.stringify(seed)}));
  else localStorage.setItem(key,JSON.stringify(seed));
 },{key:storageKey,seed,platform});
 await page.setViewportSize({width:320,height:760});
 await page.goto('/');
 const overview=page.getByRole('region',{name:'Огляд',exact:true});
 const flights=overview.getByRole('button',{name:/^Наліт/});
 const back=page.locator('.android-drone-heading').getByRole('button',{name:'Назад',exact:true});
 async function open(name:string){await page.getByRole('button',{name:new RegExp('^Summary '+name)}).click();}
 await open('many');
 await expect(flights).toContainText('1 год 24 хв · 8 польотів');
 await expect(flights).toHaveAccessibleName(/Наліт\s+1 год 24 хв\s+8 польотів/);
 const badge=overview.getByText('Готовий',{exact:true});
 await expect(badge).toBeVisible();
 expect(await badge.evaluate(node=>node.getBoundingClientRect().width<node.parentElement!.getBoundingClientRect().width)).toBe(true);
 expect((await flights.boundingBox())!.height).toBeGreaterThanOrEqual(44);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await flights.click();
 await expect(page.getByRole('region',{name:'Журнал польотів дрона'})).toBeFocused();
 await back.click();
 await expect(flights).toBeFocused();
 await back.click();
 for(const [name,count] of [['one','1 політ'],['few','2 польоти'],['empty','0 польотів']]){
  await open(name);
  await expect(flights).toContainText(count);
  await back.click();
 }
 await page.evaluate(()=>localStorage.setItem('fpv-workbench:language:v1','en'));
 await page.reload();
 await open('many');
 await expect(page.locator('.android-drone-flight-link')).toContainText('1 h 24 min · 8 flights');
});
