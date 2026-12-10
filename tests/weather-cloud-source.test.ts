import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudDisplay,parseTomorrowCloudForecast,tomorrowForecastUrl} from '../src/weather-cloud-source.ts';
import {weatherFields,type WeatherHour} from '../src/weather.ts';

test('distinguishes clear sky, fog, a direct forecast, an LCL estimate and missing data',()=>{
 const blank={time:0,...Object.fromEntries(weatherFields.map(k=>[k,null]))} as WeatherHour;
 const cloudy={...blank,temperature_2m:10,dew_point_2m:6,cloud_cover:70};
 assert.deepEqual(cloudDisplay(cloudy),{kind:'lcl',height:500});
 assert.deepEqual(cloudDisplay({...cloudy,cloud_cover:0}),{kind:'clear'});
 assert.deepEqual(cloudDisplay({...cloudy,weather_code:45,temperature_2m:6},{base:350,clear:false}),{kind:'fog'});
 assert.deepEqual(cloudDisplay({...cloudy,weather_code:48}),{kind:'fog'});
 assert.deepEqual(cloudDisplay(cloudy,{base:400,clear:false}),{kind:'forecast',height:400});
 assert.deepEqual(cloudDisplay(cloudy,{base:null,clear:true}),{kind:'clear'});
 assert.deepEqual(cloudDisplay(blank),{kind:'unknown'});
 assert.deepEqual(cloudDisplay({...cloudy,dew_point_2m:11}),{kind:'unknown'});
});

test('Tomorrow.io uses hourly metric input and preserves known clear without inventing a numeric base',()=>{
 const url=tomorrowForecastUrl(50,30,'fixture-key');
 assert.equal(url.origin,'https://api.tomorrow.io');
 assert.equal(url.searchParams.get('location'),'50,30');
 assert.equal(url.searchParams.get('timesteps'),'1h');
 assert.equal(url.searchParams.get('units'),'metric');
 const data=parseTomorrowCloudForecast({timelines:{hourly:[
  {time:'2026-12-10T13:00:00+02:00',values:{cloudBase:.65,cloudCover:60}},
  {time:'2026-12-10T12:00:00Z',values:{cloudBase:0,cloudCover:0}},
  {time:'2026-12-10T13:00:00Z',values:{cloudBase:null,cloudCover:85}},
  {time:'2026-12-10T14:00:00Z',values:{cloudBase:-2,cloudCover:85}},
  {time:'2026-12-10T15:00:00',values:{cloudBase:2}},
  {time:'bad',values:{cloudBase:2}},
 ]}});
 assert.deepEqual(Array.from(data),[
  [Date.UTC(2026,11,10,11),{base:650,clear:false}],
  [Date.UTC(2026,11,10,12),{base:null,clear:true}],
 ]);
 assert.throws(()=>parseTomorrowCloudForecast(null));
 assert.throws(()=>parseTomorrowCloudForecast({timelines:{hourly:[]}}));
});
