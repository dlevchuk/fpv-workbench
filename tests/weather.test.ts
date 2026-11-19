import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudBase,forecastUrl,parseForecast,weatherConcerns,weatherFields} from '../src/weather.ts';
test('forecast uses explicit wind units and rejects invalid coordinates',()=>{
 const url=new URL(forecastUrl(50.45,30.52));assert.equal(url.searchParams.get('wind_speed_unit'),'ms');
 for(const pair of [[NaN,0],[91,0],[0,181],[0,Infinity]]) assert.throws(()=>forecastUrl(pair[0],pair[1]));
 assert.doesNotThrow(()=>forecastUrl(0,0));
});
test('forecast retains current hour, excludes past data, keeps missing data unknown',()=>{
 const now=Date.UTC(2026,10,19,12,30);const t=Date.UTC(2026,10,19,12)/1000;
 const f=parseForecast({timezone:'Europe/Kyiv',hourly:{time:[t-3600,t,t+3600],temperature_2m:[9,10,11],wind_speed_10m:[null,-1,4],precipitation_probability:[10,150,null]}},now);
 assert.equal(f.hours.length,2);assert.equal(f.hours[0].temperature_2m,10);assert.equal(f.hours[0].wind_speed_10m,null);assert.equal(f.hours[0].precipitation_probability,null);
 assert.ok(weatherConcerns(f.hours[0]).includes('Частина даних відсутня'));
 assert.throws(()=>parseForecast({timezone:'bad',hourly:{time:[t]}},now));assert.throws(()=>parseForecast(null,now));
});
test('cloud estimate is AGL and does not invent values for missing or inconsistent inputs',()=>{
 assert.equal(cloudBase(20,12),1000);assert.equal(cloudBase(4,4),0);assert.equal(cloudBase(null,2),null);assert.equal(cloudBase(2,3),null);assert.equal(cloudBase(Infinity,2),null);
});
test('weather flags use explicit thresholds and never treat missing data as favorable',()=>{
 const h={time:0,...Object.fromEntries(weatherFields.map(k=>[k,0]))} as ReturnType<typeof parseForecast>['hours'][number];h.visibility=10000;
 assert.deepEqual(weatherConcerns(h),[]);h.wind_gusts_10m=10;h.weather_code=95;h.visibility=2000;
 assert.equal(weatherConcerns(h).length,3);h.precipitation=null;assert.ok(weatherConcerns(h).includes('Частина даних відсутня'));
});
