import {expect,test,type Page} from '@playwright/test';
import {installNativeBridge,type NativeWindow} from './native-bridge';

async function openWeather(page:Page){
 await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Інструменти',exact:true}).click();
 await page.getByRole('button',{name:'Погода для польотів',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Погода для польотів',exact:true})).toBeVisible();
}

test('Android forecast is explicit, uses one cursor and keeps cached data offline',async({page},testInfo)=>{
 await installNativeBridge(page);
 const now=Date.UTC(2026,4,1,9),time=Array.from({length:48},(_,i)=>now/1000+i*3600);
 await page.clock.setFixedTime(now);
 let searches=0,forecasts=0,fail=false;
 await page.route('https://geocoding-api.open-meteo.com/**',async route=>{
  searches++;
  await route.fulfill({json:{results:[{id:123,name:'Приклад',country:'Україна',latitude:1,longitude:2}]}});
 });
 await page.route('https://api.open-meteo.com/**',async route=>{
  forecasts++;
  if(fail){await route.abort();return;}
  await route.fulfill({json:{timezone:'UTC',hourly:{time,temperature_2m:time.map((_,i)=>i===1?null:12+i%4),dew_point_2m:time.map(()=>8),wind_speed_10m:time.map((_,i)=>i===1?null:2+i%4),wind_gusts_10m:time.map((_,i)=>5+i%5),precipitation_probability:time.map((_,i)=>i===1?null:i%5*20),precipitation:time.map(()=>0)}}});
 });
 await page.addInitScript(()=>sessionStorage.setItem('mock-native-documents',JSON.stringify({
  'fpv-weather-places:v1':JSON.stringify([{id:'single',name:'Єдине місце',latitude:1,longitude:2}]),
 })));
 await page.goto('/');
 await openWeather(page);
 expect({searches,forecasts}).toEqual({searches:0,forecasts:0});
 await page.getByRole('button',{name:'Вибрати нове місце',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Вибрати місце',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Погода для польотів',exact:true})).toBeHidden();
 await page.evaluate(()=>Object.values((window as NativeWindow).nativeState.listeners).forEach(callback=>callback()));
 await expect(page.getByRole('list',{name:'Збережені місця'}).getByRole('listitem')).toHaveCount(1);
 await expect(page.getByRole('heading',{name:'Погода для польотів',exact:true})).toBeFocused();
 await expect(page.getByRole('img',{name:/Єдина шкала часу/})).toHaveCount(0);
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.locationRequests)).toBe(0);
 await page.getByRole('button',{name:'Вибрати нове місце',exact:true}).click();
 await page.getByRole('searchbox',{name:'Населений пункт'}).fill('Приклад');
 expect({searches,forecasts}).toEqual({searches:0,forecasts:0});
 await page.getByRole('button',{name:'Знайти місце'}).click();
 await page.getByRole('button',{name:/Приклад/}).click();
 await expect(page.getByRole('img',{name:/Єдина шкала часу/})).toBeVisible();
 expect({searches,forecasts}).toEqual({searches:1,forecasts:1});
 await expect(page.locator('.aw-selection')).toHaveCount(1);
 await expect(page.locator('.aw-lane')).toHaveCount(3);
 const slider=page.getByRole('slider',{name:'Година прогнозу'});
 await expect(slider).toHaveAttribute('max','11');
 await expect(page.locator('.aw-cloud-summary')).toContainText('≈ 500 м');
 await slider.press('ArrowRight');
 await expect(page.locator('.aw-cloud-summary')).toContainText('Немає даних');
 await expect(page.locator('.aw-selection')).toContainText('10:00');
 await expect(page.locator('.aw-selection')).toContainText('Немає даних');
 await page.getByRole('button',{name:'48 год',exact:true}).click();
 await expect(slider).toHaveAttribute('max','47');
 await slider.press('End');
 await page.getByRole('button',{name:'6 год',exact:true}).click();
 await expect(slider).toHaveValue('5');
 await page.getByRole('button',{name:'Вітер',exact:true}).click();
 await expect(page.locator('.aw-series--gust')).toHaveCount(0);
 await expect(page.getByText('Шар приховано')).toBeVisible();
 await page.getByRole('button',{name:'Вітер',exact:true}).click();
 await expect(page.locator('.aw-series--gust')).toHaveCount(1);
 const screenshot=testInfo.outputPath('android-weather.png');
 await page.screenshot({path:screenshot});
 await testInfo.attach('Android weather preview',{path:screenshot,contentType:'image/png'});

 fail=true;
 await page.getByRole('button',{name:'Оновити',exact:true}).click();
 await expect(page.getByText(/Збережений прогноз/)).toBeVisible();
 await expect(page.locator('.aw-selection')).toBeVisible();
 await page.getByRole('button',{name:'Назад',exact:true}).click();
 await expect(page.getByRole('list',{name:'Збережені місця'})).toBeVisible();
 await expect(page.getByRole('img',{name:/Єдина шкала часу/})).toHaveCount(0);
 expect({searches,forecasts}).toEqual({searches:1,forecasts:2});
 await page.clock.setFixedTime(now+61*60000);
 await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{value:false,configurable:true}));
 await page.reload();
 await openWeather(page);
 await expect(page.getByRole('img',{name:/Єдина шкала часу/})).toHaveCount(0);
 expect({searches,forecasts}).toEqual({searches:1,forecasts:2});
 await page.getByRole('button',{name:/Єдине місце/}).filter({hasText:'Єдине місце'}).click();
 await expect(page.getByText('Збережений прогноз · 1 год тому')).toBeVisible();
 await expect(page.getByRole('button',{name:'Оновити',exact:true})).toBeDisabled();
 expect({searches,forecasts}).toEqual({searches:1,forecasts:2});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('cloud chart handles clear, fog and gaps; Tomorrow.io is explicit and failure preserves the forecast',async({page})=>{
 await installNativeBridge(page);
 const now=Date.UTC(2026,4,1,9),epoch=now/1000;
 await page.clock.setFixedTime(now);
 await page.addInitScript(()=>sessionStorage.setItem('mock-native-documents',JSON.stringify({
  'fpv-weather-places:v1':JSON.stringify([{id:'single',name:'Тестове місце',latitude:1,longitude:2}]),
 })));
 await page.route('https://api.open-meteo.com/**',route=>route.fulfill({json:{timezone:'UTC',hourly:{
  time:[epoch,epoch+3600,epoch+7200,epoch+10800,epoch+14400],
  temperature_2m:[10,6,10,null,10],dew_point_2m:[6,6,6,null,6],
  cloud_cover:[0,100,70,null,70],weather_code:[0,45,3,null,3],visibility:[10000,100,10000,null,10000],
 }}}));
 let supplemental=0,limited=false;
 await page.route('https://api.tomorrow.io/**',route=>{
  supplemental++;
  const url=new URL(route.request().url());
  expect(url.searchParams.get('location')).toBe('1,2');
  expect(url.searchParams.get('apikey')).toBe('fixture-api-key');
  if(limited)return route.fulfill({status:429});
  return route.fulfill({json:{timelines:{hourly:[
   {time:new Date(now+7200000).toISOString(),values:{cloudBase:.42,cloudCover:80}},
   {time:new Date(now+10800000).toISOString(),values:{cloudBase:null,cloudCover:100}},
  ]}}});
 });
 await page.goto('/');
 await openWeather(page);
 await page.getByRole('button',{name:/^Тестове місце /}).click();
 const summary=page.locator('.aw-cloud-summary'),slider=page.getByRole('slider',{name:'Година прогнозу'});
 await expect(summary).toContainText('Ясно за прогнозом');
 await slider.press('ArrowRight');
 await expect(summary).toContainText('Туман');
 await expect(summary).toContainText('0,1 км');
 await slider.press('ArrowRight');
 await expect(summary).toContainText('≈ 500 м');
 await expect(page.locator('.aw-series--lcl circle')).not.toHaveCount(0);
 const loadClouds=page.getByRole('button',{name:'Завантажити прогноз основи хмар'});
 await expect(loadClouds).toBeDisabled();
 await expect(page.getByLabel('API-ключ Tomorrow.io')).toHaveCount(0);
 await page.getByRole('button',{name:'Джерела погоди',exact:true}).click();
 const key=page.getByLabel('API-ключ Tomorrow.io');
 await expect(key).toHaveAttribute('type','password');
 await key.fill('fixture-api-key');
 await page.getByRole('button',{name:'Задати ключ',exact:true}).click();
 await expect(key).toHaveValue('');
 await expect(page.getByRole('status')).toContainText('Ключ задано на цей сеанс');
 expect(supplemental).toBe(0);
 await page.getByRole('button',{name:'Повернутися до прогнозу'}).click();
 await expect(summary).toContainText('≈ 500 м');
 await expect(page.getByText('Запит надішле координати цього місця Tomorrow.io.')).toBeVisible();
 expect(supplemental).toBe(0);
 await loadClouds.click();
 await expect(summary).toContainText('Основа хмар · Tomorrow.io');
 await expect(summary).toContainText('420 м');
 expect(supplemental).toBe(1);
 await slider.press('ArrowRight');
 await expect(summary.getByText('Немає даних',{exact:true})).toBeVisible();
 await slider.press('ArrowLeft');
 limited=true;
 await page.getByRole('button',{name:'Завантажити прогноз основи хмар'}).click();
 await expect(page.getByRole('status')).toContainText('Досягнуто ліміт');
 await expect(summary).toContainText('≈ 500 м');
 expect(supplemental).toBe(2);
 expect(await page.evaluate(()=>JSON.stringify(localStorage).includes('fixture-api-key')||JSON.stringify(sessionStorage).includes('fixture-api-key'))).toBe(false);
 const openSourcesInSettings=async()=>{
  await page.getByRole('navigation',{name:'Навігація Android'}).getByRole('button',{name:'Налаштування',exact:true}).click();
  await page.getByRole('button',{name:'Джерела погоди',exact:true}).click();
 };
 await openSourcesInSettings();
 await expect(page.getByRole('status')).toContainText('Ключ задано на цей сеанс');
 await expect(key).toHaveValue('');
 await page.reload();
 await openSourcesInSettings();
 await expect(page.getByRole('status')).toContainText('Ключ не задано');
 await expect(key).toHaveValue('');
 expect(supplemental).toBe(2);
});
