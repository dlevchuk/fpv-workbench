import {weatherFields,type Forecast} from './weather.ts';
export const weatherCacheKey='fpv-workbench:weather-cache:v1';
export type CachedForecast={version:1;forecast:Forecast;location:{id:string;name:string;latitude:number;longitude:number};receivedAt:number};
export function decodeWeatherCache(raw:string,now=Date.now()):CachedForecast{
 if(raw.length>200000)throw new Error('Invalid weather cache');
 const d=JSON.parse(raw),p=d?.location,f=d?.forecast;if(d?.version!==1||!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>120||typeof p.id!=='string'||!Number.isFinite(p.latitude)||Math.abs(p.latitude)>90||!Number.isFinite(p.longitude)||Math.abs(p.longitude)>180||!Number.isFinite(d.receivedAt)||d.receivedAt<=0||d.receivedAt>now+300000||!f||typeof f.timezone!=='string'||!Array.isArray(f.hours)||f.hours.length<1||f.hours.length>48)throw new Error('Invalid weather cache');new Intl.DateTimeFormat('en',{timeZone:f.timezone});
 let previous=-Infinity;for(const h of f.hours){if(!Number.isFinite(h.time)||h.time<=previous||!Number.isFinite(new Date(h.time).getTime()))throw new Error('Invalid weather cache');previous=h.time;for(const key of weatherFields){const value=h[key];if(value!==null&&(typeof value!=='number'||!Number.isFinite(value)))throw new Error('Invalid weather cache');if(value!==null&&(['cloud_cover','precipitation_probability'].includes(key)&&(value<0||value>100)||['wind_speed_10m','wind_gusts_10m','visibility','precipitation'].includes(key)&&value<0))throw new Error('Invalid weather cache');}if(h.is_day!==undefined&&h.is_day!==null&&h.is_day!==0&&h.is_day!==1)throw new Error('Invalid weather cache');}
 return d;
}
export function closestHour(forecast:Forecast,now=Date.now()){return forecast.hours.reduce((best,h,i)=>Math.abs(h.time-now)<Math.abs(forecast.hours[best].time-now)?i:best,0);}
