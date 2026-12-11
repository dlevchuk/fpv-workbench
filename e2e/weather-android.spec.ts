import {expect,test,type Page} from '@playwright/test';
import {installNativeBridge,type NativeWindow} from './native-bridge';

async function openWeather(page:Page){
 await page.getByRole('navigation',{name:/^Навігація(?: Android)?$/}).getByRole('button',{name:'Інструменти',exact:true}).click();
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
 await expect(page.getByRole('img',{name:/Погодинний графік основи хмар/})).toHaveCount(0);
 expect(await page.evaluate(()=>(window as NativeWindow).nativeState.locationRequests)).toBe(0);
 await page.getByRole('button',{name:'Вибрати нове місце',exact:true}).click();
 await page.getByRole('searchbox',{name:'Населений пункт'}).fill('Приклад');
 expect({searches,forecasts}).toEqual({searches:0,forecasts:0});
 await page.getByRole('button',{name:'Знайти місце'}).click();
 await page.getByRole('button',{name:/Приклад/}).click();
 await expect(page.getByRole('img',{name:/Погодинний графік основи хмар/})).toBeVisible();
 expect({searches,forecasts}).toEqual({searches:1,forecasts:1});
 const hours=page.getByRole('group',{name:'Години прогнозу'});
 const activeHour=()=>hours.getByRole('button',{pressed:true});
 await expect(hours.getByRole('button')).toHaveCount(48);
 await expect(page.locator('.aw-cloud-summary')).toContainText('≈ 500 м');
 await activeHour().press('ArrowRight');
 await expect(activeHour()).toHaveAccessibleName(/10:00/);
 await expect(page.locator('.aw-cloud-summary')).toContainText('Немає даних');
 await expect(page.getByRole('term').first()).toBeVisible();
 await activeHour().press('End');
 await expect(activeHour()).toHaveAttribute('data-hour','47');
 await expect(activeHour()).toBeInViewport();
 await activeHour().press('Home');
 await expect(activeHour()).toHaveAttribute('data-hour','0');
 await expect(page.getByRole('slider')).toHaveCount(0);
 const screenshot=testInfo.outputPath('android-weather.png');
 await page.screenshot({path:screenshot});
 await testInfo.attach('Android weather preview',{path:screenshot,contentType:'image/png'});

 fail=true;
 await page.getByRole('button',{name:'Оновити',exact:true}).click();
 await expect(page.getByText(/Збережений прогноз/)).toBeVisible();
 await expect(page.locator('.aw-hour-metrics')).toBeVisible();
 await page.getByRole('button',{name:'Назад',exact:true}).click();
 await expect(page.getByRole('list',{name:'Збережені місця'})).toBeVisible();
 await expect(page.getByRole('img',{name:/Погодинний графік основи хмар/})).toHaveCount(0);
 expect({searches,forecasts}).toEqual({searches:1,forecasts:2});
 await page.clock.setFixedTime(now+61*60000);
 await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{value:false,configurable:true}));
 await page.reload();
 await openWeather(page);
 await expect(page.getByRole('img',{name:/Погодинний графік основи хмар/})).toHaveCount(0);
 expect({searches,forecasts}).toEqual({searches:1,forecasts:2});
 await page.getByRole('button',{name:/Єдине місце/}).filter({hasText:'Єдине місце'}).click();
 await expect(page.getByText('Збережений прогноз · 1 год тому')).toBeVisible();
 await expect(page.getByRole('button',{name:'Оновити',exact:true})).toBeDisabled();
 expect({searches,forecasts}).toEqual({searches:1,forecasts:2});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

for(const platform of ['android','ios'] as const)test(platform+' loads DWD with the explicit weather action and keeps real line segments',async({page},testInfo)=>{
 await installNativeBridge(page,undefined,false,platform);
 const now=Date.UTC(2026,4,1,9),epoch=now/1000;
 await page.clock.setFixedTime(now);
 await page.addInitScript(platform=>{
  const key='fpv-weather-places:v1',json=JSON.stringify([{id:'single',name:'Тестове місце',latitude:50,longitude:30}]);
  if(platform==='ios')localStorage.setItem(key,json);
  else sessionStorage.setItem('mock-native-documents',JSON.stringify({[key]:json}));
 },platform);
 await page.route('https://api.open-meteo.com/**',route=>route.fulfill({json:{timezone:'UTC',hourly:{
  time:[epoch,epoch+3600,epoch+7200,epoch+10800,epoch+14400],
  temperature_2m:[10,6,10,null,10],dew_point_2m:[6,6,6,null,6],
  cloud_cover:[0,100,70,null,70],weather_code:[0,45,3,null,3],visibility:[10000,100,10000,null,10000],
 }}}));
 let supplemental=0,unavailable=false;
 await page.route('**/weather/ceiling-ua.json',route=>{
  supplemental++;
  expect(new URL(route.request().url()).search).toBe('');
  if(unavailable)return route.fulfill({status:503});
  const row=(height:number)=>{const cells=Array(91*191).fill(-1);cells[60*191+80]=height;return cells;};
  return route.fulfill({json:{version:1,run:epoch,grid:[44,22,.1,91,191],frames:[
   [epoch+3600,row(450)],[epoch+7200,row(420)],[epoch+10800,row(-1)],[epoch+14400,row(390)],
  ]}});
 });
 await page.goto('/');
 await openWeather(page);
 expect(supplemental).toBe(0);
 await page.getByRole('button',{name:/^Тестове місце /}).click();
 const summary=page.locator('.aw-cloud-summary');
 const rail=page.getByRole('group',{name:'Години прогнозу'});
 await expect(summary).toContainText('Ясно за прогнозом');
 await rail.getByRole('button',{name:/10:00/}).click();
 await expect(summary).toContainText('450 м');
 await expect(page.getByText('Видимість',{exact:true})).toBeVisible();
 await rail.getByRole('button',{name:/11:00/}).click();
 await expect(summary).toContainText('Основа хмар · DWD ICON‑EU');
 await expect(summary).toContainText('420 м');
 expect(supplemental).toBe(1);
 await expect(page.locator('.aw-series--cloud line')).toHaveCount(1);
 if(platform==='ios'&&testInfo.project.name==='mobile-chromium')await page.screenshot({path:testInfo.outputPath('ios-compact-meteogram.png')});
 await rail.getByRole('button',{name:/12:00/}).click();
 await expect(summary.getByText('Немає даних',{exact:true})).toBeVisible();
 unavailable=true;
 await page.getByRole('button',{name:'Оновити',exact:true}).click();
 await expect(page.getByText('DWD не завантажився. Доступна оцінка LCL.')).toBeVisible();
 await rail.getByRole('button',{name:/11:00/}).click();
 await expect(summary).toContainText('≈ 500 м');
 expect(supplemental).toBe(2);
 await expect(page.getByRole('button',{name:'Завантажити прогноз основи хмар'})).toHaveCount(0);
});
