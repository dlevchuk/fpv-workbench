import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudDisplay,parseCeilingFeed,ceilingFeedUrl,ceilingCoverage} from '../src/weather-cloud-source.ts';
import {weatherFields,type WeatherHour} from '../src/weather.ts';

test('distinguishes clear sky, fog, a direct forecast, an LCL estimate and missing data',()=>{
 const blank={time:0,...Object.fromEntries(weatherFields.map(k=>[k,null]))} as WeatherHour;
 const cloudy={...blank,temperature_2m:10,dew_point_2m:6,cloud_cover:70};
 assert.deepEqual(cloudDisplay(cloudy),{kind:'lcl',height:500});
 assert.deepEqual(cloudDisplay({...cloudy,cloud_cover:0}),{kind:'clear'});
 assert.deepEqual(cloudDisplay({...cloudy,weather_code:45,temperature_2m:6},{base:350,clear:false}),{kind:'forecast',height:350});
 assert.deepEqual(cloudDisplay({...cloudy,weather_code:48}),{kind:'fog'});
 assert.deepEqual(cloudDisplay(cloudy,{base:400,clear:false}),{kind:'forecast',height:400});
 assert.deepEqual(cloudDisplay(cloudy,{base:null,clear:true}),{kind:'clear'});
 assert.deepEqual(cloudDisplay(blank),{kind:'unknown'});
 assert.deepEqual(cloudDisplay({...cloudy,dew_point_2m:11}),{kind:'unknown'});
});

test('DWD feed selects the requested cell, skips missing hours and rejects stale or invalid data',()=>{
 const run=Date.UTC(2026,11,11,6)/1000;
 const now=(run+3600)*1000;
 const heights=Array(91*191).fill(-1);heights[60*191+80]=420;
 const empty=Array(91*191).fill(-1);
 const input={version:1,run,grid:[44,22,.1,91,191],frames:[[run+3600,heights],[run+7200,empty]]};
 assert.deepEqual(Array.from(parseCeilingFeed(input,50,30,now)),[[(run+3600)*1000,{base:420,clear:false}]]);
 assert.equal(parseCeilingFeed(input,51,30,now).size,0);
 assert.throws(()=>parseCeilingFeed(input,55,30,now));
 assert.throws(()=>parseCeilingFeed(input,50,30,(run+13*3600)*1000));
 assert.throws(()=>parseCeilingFeed({...input,grid:[44,22,.1,90,191]},50,30,now));
 assert.throws(()=>parseCeilingFeed({...input,frames:[...input.frames,input.frames[0]]},50,30,now));
 assert.throws(()=>parseCeilingFeed({...input,frames:[[run+3600,[0]]]},50,30,now));
 assert.equal(ceilingCoverage(46.48,30.73),true);
});

test('feed URL is the same for all locations and does not accept credentials or tracking parameters',()=>{
 assert.equal(ceilingFeedUrl(undefined,'http://127.0.0.1:4173/').href,'http://127.0.0.1:4173/weather/ceiling-ua.json');
 assert.throws(()=>ceilingFeedUrl('https://weather.example/?key=test','https://example.org/'));
 assert.throws(()=>ceilingFeedUrl('https://abc:123@example.org/','https://example.org/'));
 assert.throws(()=>ceilingFeedUrl('http://weather.example/','https://example.org/'));
});
