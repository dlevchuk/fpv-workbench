import {test,expect} from '@playwright/test';
import {installNativeBridge} from './native-bridge';

test('updates require an explicit request and expose newer preview APKs',async({page})=>{
 await installNativeBridge(page);
 let requests=0;
 await page.route('https://api.github.com/**',async route=>{
  requests++;
  expect(route.request().headers().authorization).toBeUndefined();
  await route.fulfill({json:[{tag_name:'v9.0.0-rc.1',prerelease:true,draft:false,published_at:'2026-12-04T00:00:00Z',body:'Release notes',assets:[{name:'app.apk',browser_download_url:'https://github.com/dlevchuk/fpv-workbench/releases/download/v9.0.0-rc.1/app.apk'}]}]});
 });
 await page.goto('/');
 await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Налаштування',exact:true}).click();
 await page.getByRole('button',{name:'Оновлення',exact:true}).click();
 expect(requests).toBe(0);
 await page.getByRole('button',{name:'Перевірити оновлення',exact:true}).click();
 await expect(page.getByText('У цьому каналі ще немає релізів.',{exact:true})).toBeVisible();
 await page.getByLabel('Канал оновлень').selectOption('preview');
 await page.getByRole('button',{name:'Перевірити оновлення',exact:true}).click();
 await expect(page.getByRole('link',{name:'Завантажити APK'})).toHaveAttribute('href',/v9.0.0-rc.1/);
 expect(requests).toBe(2);
});
