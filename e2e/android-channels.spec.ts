import {expect,test,type Page} from '@playwright/test';
import {installNativeBridge} from './native-bridge';

async function openChannels(page:Page) {
  await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Інструменти',exact:true}).click();
  await page.getByRole('button',{name:'Розподіл відеоканалів',exact:true}).click();
}

test('Android channels preserve fixed pilots, present three options on one map, and migrate legacy settings',async({page})=>{
 await installNativeBridge(page);
 await page.addInitScript(()=>{
  if(sessionStorage.getItem('mock-native-documents'))return;
  sessionStorage.setItem('mock-native-documents',JSON.stringify({
   'fpv-channels:v1':JSON.stringify({version:1,enabled:['R'],anchor:'R1',pilots:4,excluded:[]}),
  }));
 });
 await page.setViewportSize({width:320,height:700});
 await page.goto('/');
 await openChannels(page);
 await expect(page.getByRole('button',{name:'Пілот 1',exact:true})).toContainText('R1');
 await expect(page.getByRole('button',{name:'Пілот 2',exact:true})).toContainText('Підібрати канал');
 const pilot=page.getByRole('button',{name:'Пілот 3',exact:true});
 const picker=page.getByRole('dialog',{name:'Пілот 3',exact:true});
 await expect(page.locator('.android-channel-pilots select')).toHaveCount(0);
 await pilot.click();
 await expect(picker.getByRole('button',{name:'Підібрати канал',exact:true})).toHaveAttribute('aria-pressed','true');
 await picker.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(pilot).toBeFocused();
 await expect(pilot).toContainText('Підібрати канал');
 await pilot.click();
 await picker.getByRole('button',{name:/^R6 · /}).click();
 await expect(pilot).toContainText('R6');
 await page.getByRole('button',{name:'Підібрати варіанти',exact:true}).click();
 const choices=page.getByRole('group',{name:'Варіанти розподілу'});
 await expect(choices.getByRole('button')).toHaveCount(3);
 const list=page.locator('.android-channel-spectrum-rows');
 await expect(list.getByRole('listitem')).toHaveCount(4);
 await expect(list.getByRole('listitem').nth(0)).toContainText('Пілот 1 · R1');
 await expect(list.getByRole('listitem').nth(2)).toContainText('Пілот 3 · R6');
 await expect(list.getByRole('listitem').nth(2)).toContainText('Зафіксований');
 await expect(list.getByRole('listitem').nth(1)).toContainText('Запропонований');
 const first=await list.innerText();
 await choices.getByRole('button',{name:/Варіант 2/}).click();
 expect(await list.innerText()).not.toBe(first);
 await expect(list.getByRole('listitem').nth(2)).toContainText('Пілот 3 · R6');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.reload();
 await openChannels(page);
 await expect(pilot).toContainText('R6');
});

test('Android treats equal-frequency aliases as a conflict and only checks a fully fixed plan',async({page})=>{
 await installNativeBridge(page);
 await page.addInitScript(()=>sessionStorage.setItem('mock-native-documents',JSON.stringify({
  'fpv-channels:v1':JSON.stringify({version:1,enabled:['F','R'],anchor:'F8',pilots:2,excluded:[],fixed:['F8','R7']}),
 })));
 await page.goto('/');
 await openChannels(page);
 const check=page.getByRole('button',{name:'Перевірити канали',exact:true});
 await check.click();
 await expect(page.getByRole('alert')).toContainText('однакову частоту');
 await page.getByRole('button',{name:'Пілот 2',exact:true}).click();
 const picker=page.getByRole('dialog',{name:'Пілот 2',exact:true});
 await expect(picker.getByRole('button',{name:/^R7 · /})).toHaveAttribute('aria-pressed','true');
 await picker.getByRole('button',{name:/^R1 · /}).click();
 await check.click();
 await expect(page.getByRole('heading',{name:'Усі канали зафіксовано'})).toBeVisible();
 await expect(page.getByRole('group',{name:'Варіанти розподілу'})).toHaveCount(0);
 await expect(page.locator('.android-channel-spectrum-rows').getByText('Зафіксований',{exact:false})).toHaveCount(2);
});

test('Android uses band chips without a channel exclusion list, and keeps legacy exclusions for backups',async({page})=>{
 await installNativeBridge(page);
 await page.addInitScript(()=>{
  if(sessionStorage.getItem('mock-native-documents'))return;
  sessionStorage.setItem('mock-native-documents',JSON.stringify({
   'fpv-channels:v1':JSON.stringify({version:1,enabled:['R'],anchor:'R1',pilots:4,excluded:['R6']}),
  }));
 });
 await page.setViewportSize({width:320,height:700});
 await page.goto('/');
 await openChannels(page);

 const group=page.getByRole('group',{name:'Доступні діапазони'});
 const bandR=group.getByRole('button',{name:'R',exact:true});
 const bandF=group.getByRole('button',{name:'F',exact:true});
 await expect(group.getByRole('button')).toHaveCount(7);
 await expect(page.getByRole('checkbox')).toHaveCount(0);
 await expect(page.getByText('Доступні канали',{exact:true})).toHaveCount(0);
 await expect(bandR).toHaveAttribute('aria-pressed','true');
 await expect(bandF).toHaveAttribute('aria-pressed','false');
 await expect(page.getByText('Окремі канали, виключені раніше, тут не фільтруються.')).toBeVisible();

 await bandF.click();
 await expect(bandF).toHaveAttribute('aria-pressed','true');
 const pilot=page.getByRole('button',{name:'Пілот 3',exact:true});
 const picker=page.getByRole('dialog',{name:'Пілот 3',exact:true});
 await pilot.click();
 await expect(picker.getByRole('button',{name:/^F1 · /})).toBeVisible();
 await picker.getByRole('button',{name:/^R6 · /}).click();
 await expect(pilot).toContainText('R6');
 await bandF.click();
 await expect(bandF).toHaveAttribute('aria-pressed','false');
 await pilot.click();
 await expect(picker.getByRole('button',{name:/^F1 · /})).toHaveCount(0);
 await picker.getByRole('button',{name:'Скасувати',exact:true}).click();

 await page.getByRole('button',{name:'Підібрати варіанти',exact:true}).click();
 await expect(page.locator('.android-channel-spectrum-rows').getByRole('listitem').nth(2)).toContainText('R6');
 await page.getByRole('button',{name:'Змінити',exact:true}).click();
 await page.getByRole('button',{name:'Скинути параметри',exact:true}).click();
 await expect(pilot).toContainText('Підібрати канал');
 expect(await page.evaluate(()=>JSON.parse(JSON.parse(sessionStorage.getItem('mock-native-documents')!)['fpv-channels:v1']).excluded)).toEqual(['R6']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
