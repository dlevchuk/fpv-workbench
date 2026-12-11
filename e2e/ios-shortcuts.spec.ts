import {expect,test,type Page} from '@playwright/test';
import {emptyCabinet,newDrone,storageKey} from '../src/inventory-store';

test.use({timezoneId:'Europe/Kyiv'});

const link=(action:string,id=1)=>'com.dlevchuk.fpvworkbench://shortcut/'+action+'?id=90000000-0000-4000-8000-'+String(id).padStart(12,'0');
type ShortcutWindow=Window&{sendIosShortcut?:(url:string)=>void;shortcutListeners:Record<string,(event:{url:string})=>void>};
async function mockIosShortcuts(page:Page, cold?:string,seed?:string) {
 await page.addInitScript(({cold,key,seed})=>{
  const win=window as ShortcutWindow;
  Object.defineProperty(win,'webkit',{value:{messageHandlers:{bridge:{}}}});
  const listeners:ShortcutWindow['shortcutListeners']={};
  win.shortcutListeners=listeners;
  let serial=0;
  if(seed&&!sessionStorage.getItem('ios-fixture-seeded')){
   localStorage.setItem(key,seed);
   sessionStorage.setItem('ios-fixture-seeded','yes');
  }
  if(cold&&!sessionStorage.getItem('ios-mock-last-url'))sessionStorage.setItem('ios-mock-last-url',cold);
  win.sendIosShortcut=url=>{
   sessionStorage.setItem('ios-mock-last-url',url);
   Object.values(listeners).forEach(cb=>cb({url}));
  };
  Object.assign(win,{Capacitor:{
   PluginHeaders:[{name:'App',methods:[
    {name:'addListener',rtype:'callback'},
    {name:'removeListener',rtype:'promise'},
    {name:'getLaunchUrl',rtype:'promise'},
   ]}],
   nativeCallback:(_plugin:string,_method:string,_options:unknown,callback:(event:{url:string})=>void)=>{
    const id=String(++serial);
    listeners[id]=callback;
    return id;
   },
   nativePromise:async(_plugin:string,method:string,options:{callbackId:string})=>{
    if(method==='removeListener'){delete listeners[options.callbackId];return;}
    if(method==='getLaunchUrl')return {url:sessionStorage.getItem('ios-mock-last-url')};
    throw Error('Unexpected iOS method: '+method);
   },
  }});
 },{cold,seed,key:storageKey});
}
async function send(page:Page,url:string) {
 await expect.poll(()=>page.evaluate(()=>Object.keys((window as ShortcutWindow).shortcutListeners).length)).toBe(1);
 await page.evaluate(url=>(window as ShortcutWindow).sendIosShortcut!(url),url);
}
async function savedWorkspace(page:Page) {
 return page.evaluate(key=>new Promise<string|null>((resolve,reject)=>{
  const open=indexedDB.open('fpv-documents',1);
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result;
   const read=db.transaction('documents').objectStore('documents').get(key);
   read.onsuccess=()=>{db.close();resolve(read.result??localStorage.getItem(key));};
   read.onerror=()=>{db.close();reject(read.error);};
  };
 }),storageKey);
}

test('iOS simulator command works cold and warm, does not write or replay after reload',async({page})=>{
 await mockIosShortcuts(page,link('record-simulator'));
 await page.goto('/');
 const form=page.getByRole('form',{name:'Нове тренування'});
 await expect(form).toBeVisible();
 expect(await savedWorkspace(page)).toBeNull();
 await page.reload();
 await expect(form).toHaveCount(0);
 await send(page,link('record-simulator')+'&extra=1');
 await expect(form).toHaveCount(0);
 await send(page,link('record-simulator',2));
 await expect(form).toBeVisible();
 await form.getByLabel('Хвилини',{exact:true}).fill('8');
 await send(page,link('record-flight',3));
 const guard=page.getByRole('dialog',{name:'Відхилити зміни?'});
 await guard.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(form.getByLabel('Хвилини',{exact:true})).toHaveValue('8');
 expect(await savedWorkspace(page)).toBeNull();
});

test('iOS last-card and flight commands navigate without changing existing records',async({page})=>{
 const board={...newDrone(),name:'Recent Quad fixture',lastOpenedAt:'2026-12-10T11:00:00Z'};
 const archived={...newDrone(),name:'Archived Quad fixture',status:'archived',lastOpenedAt:'2026-12-10T12:00:00Z'};
 const older={...newDrone(),name:'Older Quad fixture',lastOpenedAt:'2026-12-09T11:00:00Z'};
 const seed=JSON.stringify({...emptyCabinet(),drones:[older,board,archived]});
 await page.clock.setFixedTime(new Date('2026-12-10T23:30:00Z'));
 await mockIosShortcuts(page,link('last-drone'),seed);
 await page.goto('/');
 await expect(page.getByRole('heading',{name:board.name,exact:true})).toBeVisible();
 expect(await savedWorkspace(page)).toBe(seed);
 await send(page,link('record-flight',2));
 const form=page.getByRole('form',{name:'Запис польоту'});
 await expect(form.getByText(board.name,{exact:true})).toBeVisible();
 await expect(form.getByLabel('Дата',{exact:true})).toHaveValue('2026-12-11');
 expect(await savedWorkspace(page)).toBe(seed);
 await form.getByLabel('Хвилини',{exact:true}).fill('2');
 await form.getByRole('button',{name:'Обрати інший борт'}).click();
 const guard=page.getByRole('dialog',{name:'Відхилити зміни?'});
 await guard.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(form.getByLabel('Хвилини',{exact:true})).toHaveValue('2');
 await form.getByRole('button',{name:'Обрати інший борт'}).click();
 await guard.getByRole('button',{name:'Відхилити зміни',exact:true}).click();
 await expect(page.getByRole('button',{name:archived.name})).toHaveCount(0);
 await page.getByRole('button',{name:older.name}).click();
 await expect(form.getByText(older.name,{exact:true})).toBeVisible();
 await expect(form.getByLabel('Хвилини',{exact:true})).toHaveValue('');
 expect(await savedWorkspace(page)).toBe(seed);
 await page.reload();
 await expect(page.getByRole('heading',{name:'Дрони',exact:true})).toBeVisible();
 await expect(page.getByRole('form',{name:'Запис польоту'})).toHaveCount(0);
});
