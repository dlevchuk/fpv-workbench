import {expect,test} from '@playwright/test';
import {emptyCabinet,newDrone} from '../src/inventory-store';
import {parseBackup} from '../src/backup-format';
import {writeZip} from '../src/zip';

test('iOS ZIP save, share and restore use the native bridge and require confirmation',async({page})=>{
 const cabinet={...emptyCabinet(),drones:[{...newDrone(),name:'ZIP fixture'}]};
 const encode=new TextEncoder();
 const bytes=writeZip({
  'manifest.json':encode.encode(JSON.stringify({format:'fpv-workbench',version:1,date:'2026-10-01T00:00:00Z'})),
  'cabinet.json':encode.encode(JSON.stringify(cabinet)),
  'places.json':encode.encode('[]'),
  'channels.json':encode.encode('null'),
 });
 await page.addInitScript(()=>{
  Object.defineProperty(window,'webkit',{value:{messageHandlers:{bridge:{}}}});
  Object.assign(window,{Capacitor:{
   PluginHeaders:[{name:'WorkbenchZip',methods:['open','save','share'].map(name=>({name,rtype:'promise'}))}],
   nativePromise:async(plugin:string,method:string,options:Record<string,string>)=>{
    if(plugin!=='WorkbenchZip')throw new Error('Unexpected plugin '+plugin);
    if(method==='open'){const base64=sessionStorage.getItem('fixture-zip');return base64?{cancelled:false,base64}:{cancelled:true};}
    sessionStorage.setItem('fixture-'+method,JSON.stringify(options));
    return {cancelled:method==='share'};
   },
  }});
 });
 await page.goto('/');
 await page.getByRole('navigation',{name:'Навігація',exact:true}).getByRole('button',{name:'Налаштування'}).click();
 await page.getByRole('button',{name:'Дані та резервні копії',exact:true}).click();
 await page.getByRole('button',{name:'Створити ZIP-копію',exact:true}).click();
 await expect(page.getByText('ZIP-копію створено.',{exact:true})).toBeVisible();
 const saved=JSON.parse((await page.evaluate(()=>sessionStorage.getItem('fixture-save')))!);
 expect(saved.name).toMatch(/^fpv-workbench-\d{4}-\d{2}-\d{2}\.zip$/);
 expect(parseBackup(Buffer.from(saved.base64,'base64'),true).data.drones).toHaveLength(0);
 await page.getByRole('button',{name:'Поділитися ZIP',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('fixture-share'))).toBeTruthy();
 await expect(page.getByText('ZIP-копію створено.',{exact:true})).toHaveCount(0);
 const panel=page.getByRole('region',{name:'Резервні копії',exact:true});
 await panel.getByRole('button',{name:'Відновити з файлу',exact:true}).click();
 await expect(panel.getByRole('heading',{name:'Перегляд резервної копії'})).toHaveCount(0);
 await page.evaluate(value=>sessionStorage.setItem('fixture-zip',value),Buffer.from(bytes).toString('base64'));
 await panel.getByRole('button',{name:'Відновити з файлу',exact:true}).click();
 await expect(panel.getByRole('heading',{name:'Перегляд резервної копії'})).toBeVisible();
 await expect(panel.getByText(/Дрони: 1/)).toBeVisible();
 await panel.getByRole('button',{name:'Підтвердити відновлення',exact:true}).click();
 await page.getByRole('dialog',{name:'Підтвердити відновлення'}).getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(panel.getByRole('heading',{name:'Перегляд резервної копії'})).toBeVisible();
 await panel.getByRole('button',{name:'Скасувати',exact:true}).click();
 await page.getByRole('navigation',{name:'Навігація',exact:true}).getByRole('button',{name:'Дрони',exact:true}).click();
 await expect(page.getByRole('button',{name:/^ZIP fixture/})).toHaveCount(0);
 await page.getByRole('navigation',{name:'Навігація',exact:true}).getByRole('button',{name:'Налаштування'}).click();
 await page.getByRole('button',{name:'Дані та резервні копії',exact:true}).click();
 await panel.getByRole('button',{name:'Відновити з файлу',exact:true}).click();
 await panel.getByRole('button',{name:'Підтвердити відновлення',exact:true}).click();
 await page.getByRole('dialog',{name:'Підтвердити відновлення'}).getByRole('button',{name:'Підтвердити відновлення',exact:true}).click();
 await expect(page.getByRole('button',{name:/^ZIP fixture/})).toBeVisible();
});
