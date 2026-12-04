import { test, expect } from '@playwright/test';
import { createDemoCabinet } from '../src/demo';

const cabinetKey = 'betaflight-vault:v1';
const placesKey = 'fpv-weather-places:v1';
const seed = createDemoCabinet(new Date(2026, 10, 19, 12));

test('demo comparison and quick flights leave personal records and places unchanged', async ({ page }) => {
  const personal = JSON.stringify({ version: 2, profile: { name: 'Personal team' }, drones: [] });
  const places = JSON.stringify([{ id: 'personal-place', name: 'Personal field', latitude: 50, longitude: 30 }]);
  await page.goto('/');
  await page.evaluate(({ personal, places, cabinetKey, placesKey }) => {
    localStorage.setItem(cabinetKey, personal);
    localStorage.setItem(placesKey, places);
  }, { personal, places, cabinetKey, placesKey });
  await page.goto('/?demo=1');

  const guide = page.getByRole('navigation', { name: 'Знайомство з Workbench' });
  await guide.getByRole('button', { name: /1\. Обрати дрон/ }).click();
  await expect(page.getByRole('heading', { name: 'Паспорт та комплектація' })).toBeVisible();
  await guide.getByRole('button', { name: /2\. Переглянути історію/ }).click();
  await expect(page.getByRole('heading', { name: 'Історія конфігурацій' })).toBeVisible();
  await guide.getByRole('button', { name: /3\. Порівняти конфіги/ }).click();
  const base = page.getByRole('combobox', { name: 'Базовий snapshot', exact: true });
  await base.selectOption({ label: 'Before PID tuning' });
  await page.getByRole('button', { name: 'Порівняти з попереднім', exact: true }).click();
  await expect(base.locator('option:checked')).toHaveText('After GPS setup');
  await page.getByRole('button', { name: 'Зняти позначку «Перевірена»', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Позначити як перевірену', exact: true })).toBeVisible();

  await page.getByRole('navigation', { name: 'Вкладки інструментів' }).getByRole('button', { name: 'Мої дрони', exact: true }).click();
  await page.getByRole('button', { name: 'Додати політ для Freestyle 5″', exact: true }).click();
  await page.getByRole('button', { name: 'Повторити тривалість останнього: 00:05:30', exact: true }).click();
  await page.getByRole('button', { name: 'Зберегти політ', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Freestyle 5″' })).toContainText('01:05:30');
  expect(await page.evaluate(key => localStorage.getItem(key), cabinetKey)).toBe(personal);
  expect(await page.evaluate(key => localStorage.getItem(key), placesKey)).toBe(places);
  await page.getByRole('button', { name: 'Вийти з демо', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Мої дрони', exact: true })).toBeVisible();
  await expect(page.getByText('Personal team', { exact: true })).toBeVisible();
});

test('personal flight and verification metadata persist without rewriting original CLI', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), { key: cabinetKey, data: seed });
  await page.reload();
  await page.getByRole('button', { name: 'Додати політ для Freestyle 5″', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Хвилини', exact: true }).fill('4');
  await page.getByRole('spinbutton', { name: 'Секунди', exact: true }).fill('15');
  await page.getByRole('button', { name: 'Зберегти політ', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Freestyle 5″' })).toContainText('01:04:15');
  await page.getByRole('button',{name:'Freestyle 5″',exact:true}).click();await page.getByRole('button',{name:'Конфіги',exact:true}).click();await page.getByRole('button',{name:'Імпортувати / порівняти CLI',exact:true}).click();
  await page.getByRole('button', { name: 'Зняти позначку «Перевірена»', exact: true }).click();
  await expect(page.getByRole('button',{name:'Позначити як перевірену',exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('row').filter({ hasText: 'Freestyle 5″' })).toContainText('01:04:15');
  const stored = await page.evaluate(async key=>{const db=await new Promise<IDBDatabase>(resolve=>{const r=indexedDB.open('fpv-documents',1);r.onsuccess=()=>resolve(r.result);});return await new Promise(resolve=>{const r=db.transaction('documents').objectStore('documents').get(key);r.onsuccess=()=>{db.close();resolve(JSON.parse(r.result));};});},cabinetKey);
  expect(stored.drones[0].flights).toHaveLength(13);
  expect(stored.drones[0].snapshots.at(-1)).toEqual({ ...seed.drones[0].snapshots.at(-1), verified: false });
});

test('weather uses explicit requests, handles denied location and restores saved places', async ({ page }) => {
  let forecastRequests = 0;
  let searchRequests = 0;
  const start = Math.floor(Date.now() / 3_600_000) * 3600;
  await page.route('https://geocoding-api.open-meteo.com/**', async route => {
    searchRequests++;
    await route.fulfill({ json: { results: [{ id: 703448, name: 'Київ', country: 'Україна', latitude: 50.45, longitude: 30.52 }] } });
  });
  await page.route('https://api.open-meteo.com/**', async route => {
    forecastRequests++;
    await route.fulfill({ json: { timezone: 'Europe/Kyiv', hourly: {
      time: [start, start + 3600, start + 7200], temperature_2m: [12, 13, 14], dew_point_2m: [8, 8, 9],
      wind_speed_10m: [2, 3, null], wind_gusts_10m: [4, 6, null], precipitation_probability: [0, 10, 20],
      precipitation: [0, 0, 0], visibility: [10000, 10000, 9000], cloud_cover: [20, 30, 40], weather_code: [1, 1, 2],
    } } });
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', { value: {
      getCurrentPosition: (_success: unknown, failure: (error: { code: number }) => void) => failure({ code: 1 }),
    } });
  });
  await page.goto('/');
  const weatherTab = page.getByRole('navigation', { name: 'Вкладки інструментів' }).getByRole('button', { name: 'weather.ts', exact: true });
  await weatherTab.click();
  await expect(page.getByRole('heading', { name: 'Оберіть місце польотів' })).toBeVisible();
  expect(forecastRequests).toBe(0);
  expect(searchRequests).toBe(0);
  await page.getByRole('button', { name: 'Визначити моє місце', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Доступ до геопозиції не надано');
  await page.getByRole('searchbox', { name: 'Населений пункт', exact: true }).fill('Київ');
  await page.getByRole('button', { name: 'Знайти місце', exact: true }).click();
  await page.getByRole('list', { name: 'Результати пошуку місць' }).getByRole('button').first().click();
  await expect(page.getByRole('region', { name: 'Графік вітру та поривів' })).toBeVisible();
  expect(searchRequests).toBe(1);
  expect(forecastRequests).toBe(1);
  await page.getByRole('slider').fill('1');
  await expect(page.getByRole('combobox', { name: 'Година прогнозу', exact: true })).toHaveValue('1');
  page.once('dialog', dialog => dialog.accept('Тестове поле'));
  await page.getByRole('button', { name: 'Зберегти місце', exact: true }).click();
  await expect(page.getByRole('list',{name:'Збережені місця'}).getByRole('button',{name:/^Тестове поле/})).toBeVisible();
  await page.reload();
  await weatherTab.click();
  const saved = page.getByRole('list', { name: 'Збережені місця' });
  await expect(saved.getByRole('button', { name: /^Тестове поле/ })).toBeVisible();
  expect(forecastRequests).toBe(1);
  await saved.getByRole('button', { name: /^Тестове поле/ }).click();
  await expect(page.getByRole('region', { name: 'Графік вітру та поривів' })).toBeVisible();
  expect(forecastRequests).toBe(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('web Graphite themes persist while preserving IDE navigation and demo isolation',async({page},testInfo)=>{
 await page.emulateMedia({colorScheme:'dark'});
 await page.goto('/');
 await expect(page.locator('.native-android')).toHaveCount(0);
 await expect(page.locator('.ide-titlebar .quad-logo')).toBeVisible();
 const theme=page.getByRole('combobox',{name:'Тема',exact:true});
 await theme.selectOption('light');
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await page.reload();
 await expect(theme).toHaveValue('light');
 await expect(page.getByRole('navigation',{name:'Вкладки інструментів'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const shot=testInfo.outputPath('web-graphite-light.png');
 await page.screenshot({path:shot});await testInfo.attach('Web Graphite light',{path:shot,contentType:'image/png'});
 await theme.selectOption('system');
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.emulateMedia({colorScheme:'light'});
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await theme.selectOption('dark');
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 const darkShot=testInfo.outputPath('web-graphite-dark.png');
 await page.screenshot({path:darkShot});await testInfo.attach('Web Graphite dark',{path:darkShot,contentType:'image/png'});
});
