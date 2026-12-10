import {test,expect} from '@playwright/test';
import {installNativeBridge,type NativeWindow} from './native-bridge';

test('updates require an explicit request and expose newer preview APKs',async({page})=>{
 await installNativeBridge(page);
 let requests=0;
 await page.route('https://api.github.com/**',async route=>{
  requests++;
  expect(route.request().headers().authorization).toBeUndefined();
  await route.fulfill({json:[{tag_name:'v9.0.0-rc.1',prerelease:true,draft:false,published_at:'2026-12-04T00:00:00Z',body:'Release notes',assets:[
   {name:'fpv-workbench-9.0.0-rc.1-android.apk',size:14_000_000,browser_download_url:'https://github.com/dlevchuk/fpv-workbench/releases/download/v9.0.0-rc.1/fpv-workbench-9.0.0-rc.1-android.apk'},
   {name:'SHA256SUMS',browser_download_url:'https://github.com/dlevchuk/fpv-workbench/releases/download/v9.0.0-rc.1/SHA256SUMS'},
  ]}]});
 });
 await page.goto('/');
 await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Налаштування',exact:true}).click();
 await page.getByRole('button',{name:'Оновлення',exact:true}).click();
 const preview=page.getByRole('switch',{name:'Тестові версії'});
 await expect(preview).not.toBeChecked();
 await expect(page.getByText('Ще не перевіряли',{exact:true})).toBeVisible();
 expect(requests).toBe(0);
 await page.getByRole('button',{name:'Перевірити оновлення',exact:true}).click();
 await expect(page.getByText('У цьому каналі ще немає релізів.',{exact:true})).toBeVisible();
 await preview.check();
 await expect(preview).toBeChecked();
 await expect(page.getByText('Ще не перевіряли',{exact:true})).toBeVisible();
 expect(requests).toBe(1);
 await page.getByRole('button',{name:'Перевірити оновлення',exact:true}).click();
 const calls=()=>page.evaluate(()=>(window as NativeWindow).nativeState.updateCalls.map(item=>item.method));
 const button=page.getByRole('button',{name:'Завантажити й встановити'});
 await expect(button).toBeVisible();
 await expect(page.getByText('Release notes',{exact:true})).toBeVisible();
 await expect(page.getByText('Розмір APK: 14 МБ',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Відкрити реліз на GitHub'})).toHaveAttribute('href',/\/releases\/tag\/v9.0.0-rc.1$/);
 expect(requests).toBe(2);
 expect(await calls()).toEqual([]);
 await page.evaluate(()=>(window as NativeWindow).nativeState.updateFailure=true);
 await button.click();
 await expect(page.getByRole('alert')).toHaveText('APK не пройшов перевірку. Встановлення не розпочато.');
 expect(await calls()).toEqual(['prepare']);
 await page.evaluate(()=>(window as NativeWindow).nativeState.updateFailure=false);
 await button.click();
 await expect(page.getByText('Перевірена збірка: 99')).toBeVisible();
 await expect(page.getByRole('button',{name:'Налаштування дозволу Android'})).toBeVisible();
 expect(await calls()).toEqual(['prepare','prepare','install']);
 await page.getByRole('button',{name:'Налаштування дозволу Android'}).click();
 await page.evaluate(()=>(window as NativeWindow).nativeState.updatePermission=true);
 await page.getByRole('button',{name:'Відкрити встановлення'}).click();
 await expect(page.getByText('Підтвердьте оновлення в системному вікні Android.')).toBeVisible();
 expect(await calls()).toEqual(['prepare','prepare','install','openInstallSettings','install']);
 await page.reload();
 await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Налаштування',exact:true}).click();
 await page.getByRole('button',{name:'Оновлення',exact:true}).click();
 await expect(preview).toBeChecked();
 expect(await calls()).toEqual([]);
 expect(requests).toBe(2);
});

test('Android backups preview before restore and reset requires exact confirmation',async({page})=>{
 await installNativeBridge(page);
 await page.goto('/');
 await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Налаштування',exact:true}).click();
 await page.getByRole('button',{name:'Дані та резервні копії',exact:true}).click();
 await page.getByRole('button',{name:'Створити ZIP-копію',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'ZIP-копію створено.'})).toBeVisible();
 await page.evaluate(()=>{
  const state=(window as NativeWindow).nativeState;
  state.files.archive=state.exports.at(-1)?.base64??'';
 });
 await page.getByRole('button',{name:'Відновити з файлу',exact:true}).click();
 const preview=page.getByRole('region',{name:'Перегляд резервної копії'});
 await expect(preview).toBeVisible();
 const afterValidation=await page.evaluate(()=>(window as NativeWindow).nativeState.storageWrites);
 expect(afterValidation).toBe(2); // ZIP export and successful validation each persist their own badge.
 await preview.getByRole('button',{name:'Підтвердити відновлення',exact:true}).click();
 const dialog=page.getByRole('dialog');
 await expect(dialog).toBeVisible();
 await dialog.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(dialog).toBeHidden();
 await expect(preview).toBeVisible();
 await preview.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(preview).toBeHidden();
 await expect(page.getByRole('button',{name:'Попередній стан',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Поділитися ZIP',exact:true})).toBeVisible();
 const draftKey='fpv-android:drone-draft:v1';
 await page.evaluate(key=>localStorage.setItem(key,'draft fixture'),draftKey);
 await page.getByRole('button',{name:'Скинути дані',exact:true}).click();
 await dialog.getByRole('button',{name:'Підтвердити',exact:true}).click();
 const reset=dialog.getByRole('button',{name:'Скинути дані',exact:true});
 await expect(reset).toBeDisabled();
 await dialog.getByRole('textbox').fill('видалити');
 await expect(reset).toBeDisabled();
 await dialog.getByRole('textbox').fill('ВИДАЛИТИ');
 await expect(reset).toBeEnabled();
 await dialog.getByRole('button',{name:'Скасувати',exact:true}).click();
 await expect(dialog).toBeHidden();
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.storageWrites)).toBe(afterValidation);
 expect(await page.evaluate(key=>localStorage.getItem(key),draftKey)).toBe('draft fixture');
 await page.getByRole('button',{name:'Скинути дані',exact:true}).click();
 await dialog.getByRole('button',{name:'Підтвердити',exact:true}).click();
 await dialog.getByRole('textbox').fill('ВИДАЛИТИ');
 await reset.click();
 await expect(page.getByRole('heading',{name:'Дрони',exact:true})).toBeVisible();
 expect(await page.evaluate(key=>localStorage.getItem(key),draftKey)).toBeNull();
});
