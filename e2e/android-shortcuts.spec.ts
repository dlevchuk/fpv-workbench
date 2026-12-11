import {expect,test,type Page} from '@playwright/test';
import {installNativeBridge,type NativeWindow} from './native-bridge';
import {emptyCabinet,newDrone,storageKey,type Drone} from '../src/inventory-store';

const link=(action:string)=>'com.dlevchuk.fpvworkbench://shortcut/'+action;
async function sendShortcut(page:Page,action:string){
 await expect.poll(()=>page.evaluate(()=>Object.keys((window as NativeWindow).nativeState.shortcutListeners).length)).toBe(1);
 await page.evaluate(url=>Object.values((window as NativeWindow).nativeState.shortcutListeners).forEach(callback=>callback({url})),link(action));
}
async function seed(page:Page,drones:Drone[]){
 await page.addInitScript(({key,doc})=>sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:JSON.stringify(doc)})),{key:storageKey,doc:{...emptyCabinet(),drones}});
}

test('cold simulator shortcut opens a blank entry only once, without writing',async({page})=>{
 await installNativeBridge(page,link('record-simulator'),true);
 await page.goto('/');
 await expect(page.getByRole('form',{name:'Нове тренування'})).toBeVisible();
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.storageWrites)).toBe(0);
 await page.reload();
 await expect(page.getByRole('heading',{name:'Дрони',exact:true})).toBeVisible();
 await expect(page.getByRole('form',{name:'Нове тренування'})).toHaveCount(0);
});

test('warm flight shortcut asks which active board and preserves a declined simulator draft',async({page})=>{
 await installNativeBridge(page);
 await seed(page,[{...newDrone(),name:'Indoor Racer'},{...newDrone(),name:'Tiny Trainer'},{...newDrone(),name:'Archived aircraft',status:'archived'}]);
 await page.goto('/');
 await sendShortcut(page,'record-simulator');
 const form=page.getByRole('form',{name:'Нове тренування'});
 await expect(form).toBeVisible();
 await form.getByLabel('Хвилини',{exact:true}).fill('8');
 await sendShortcut(page,'record-flight');
 const guard=page.getByRole('dialog',{name:'Відхилити зміни?'});
 await expect(guard).toBeVisible();
 await guard.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(form.getByLabel('Хвилини',{exact:true})).toHaveValue('8');
 await sendShortcut(page,'record-flight');
 await guard.getByRole('button',{name:'Відхилити зміни',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Записати політ'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Archived aircraft'})).toHaveCount(0);
 await page.getByRole('button',{name:'Tiny Trainer'}).click();
 const real=page.getByRole('form',{name:'Запис польоту'});
 await expect(real.getByText('Tiny Trainer')).toBeVisible();
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.storageWrites)).toBe(0);
});

test('cold last-opened shortcut ignores archives and does not refresh the saved timestamp',async({page})=>{
 await installNativeBridge(page,link('last-drone'));
 await seed(page,[{...newDrone(),name:'Last UAS fixture',lastOpenedAt:'2026-12-10T11:00:00Z'},{...newDrone(),name:'Retired fixture',status:'archived',lastOpenedAt:'2026-12-10T12:00:00Z'}]);
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Last UAS fixture',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.storageWrites)).toBe(0);
});

test('an unsupported launch is ignored, and an empty cabin offers to add a board',async({page})=>{
 await installNativeBridge(page,link('unknown'));
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Дрони',exact:true})).toBeVisible();
 await sendShortcut(page,'record-flight');
 await expect(page.getByText('Спочатку додайте активний дрон.')).toBeVisible();
 const state=await page.evaluate(()=>(window as NativeWindow).nativeState.storageWrites);
 expect(state).toBe(0);
 await page.getByRole('button',{name:'Назад',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Дрони',exact:true})).toBeVisible();
});

test('cold flight shortcut drafts against the most recently opened active drone',async({page})=>{
 await installNativeBridge(page,link('record-flight'));
 await seed(page,[
  {...newDrone(),name:'Previously used',lastOpenedAt:'2026-12-10T10:00:00Z'},
  {...newDrone(),name:'Recently used',lastOpenedAt:'2026-12-10T11:00:00Z'},
  {...newDrone(),name:'Retired fixture',status:'archived',lastOpenedAt:'2026-12-10T12:00:00Z'},
 ]);
 await page.goto('/');
 const form=page.getByRole('form',{name:'Запис польоту'});
 await expect(form.getByText('Recently used',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.storageWrites)).toBe(0);
 await form.getByLabel('Хвилини',{exact:true}).fill('3');
 await form.getByRole('button',{name:'Зберегти',exact:true}).click();
 await expect(page.getByText('Політ додано. Наліт оновлено.',{exact:true})).toBeVisible();
 const saved=await page.evaluate(key=>JSON.parse(JSON.parse(sessionStorage.getItem('mock-native-documents')!)[key]).drones as Drone[],storageKey);
 expect(saved.map(d=>[d.name,d.flights.map(f=>f.durationSeconds)])).toEqual([
  ['Previously used',[]],['Recently used',[180]],['Retired fixture',[]],
 ]);
});

test('flight shortcut with one active drone needs no previous visit or chooser',async({page})=>{
 await installNativeBridge(page,link('record-flight'));
 await seed(page,[{...newDrone(),name:'Single active'},{...newDrone(),name:'Retired',status:'archived'}]);
 await page.goto('/');
 const form=page.getByRole('form',{name:'Запис польоту'});
 await expect(form.getByText('Single active',{exact:true})).toBeVisible();
 await expect(form.getByRole('button',{name:'Обрати інший борт'})).toHaveCount(0);
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.storageWrites)).toBe(0);
});
