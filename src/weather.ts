import {t} from './i18n.ts';
export const weatherFields = ['temperature_2m','dew_point_2m','wind_speed_10m','wind_gusts_10m','precipitation_probability','precipitation','visibility','cloud_cover','weather_code'] as const;
export type WeatherField = typeof weatherFields[number];
export type WeatherHour = {time:number;is_day?:number|null} & Record<WeatherField,number|null>;
export type Forecast = {hours:WeatherHour[];timezone:string};
export function forecastUrl(latitude:number, longitude:number) {
  if (!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180) throw new Error(t("Перевірте координати: широта −90…90, довгота −180…180."));
  return 'https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:String(latitude),longitude:String(longitude),hourly:[...weatherFields,'is_day'].join(','),wind_speed_unit:'ms',timezone:'auto',timeformat:'unixtime',forecast_days:'3'});
}
export function parseForecast(raw:unknown, now=Date.now()):Forecast {
  const data=raw as {timezone?:unknown;hourly?:Record<string,unknown>};
  if(!data||typeof data.timezone!=='string'||!data.hourly||!Array.isArray(data.hourly.time)) throw new Error(t("Джерело повернуло некоректний прогноз."));
  const timezone=data.timezone;
  try {new Intl.DateTimeFormat('uk',{timeZone:timezone});} catch {throw new Error(t("Невідомий часовий пояс прогнозу."));}
  const hourly=data.hourly;const times=hourly.time as unknown[];
  const hours:WeatherHour[]=[...new Map(times.flatMap((t:unknown,i:number)=>{
    if(typeof t!=='number'||!Number.isFinite(t)||t*1000<Math.floor(now/3600000)*3600000) return [];
    const hour={time:t*1000} as WeatherHour;
    for(const key of weatherFields){const a=hourly[key];const v=Array.isArray(a)?a[i]:null;hour[key]=typeof v==='number'&&Number.isFinite(v)?v:null;}
    for(const key of ['cloud_cover','precipitation_probability'] as const) if(hour[key]!==null&&(hour[key]!<0||hour[key]!>100)) hour[key]=null;
    for(const key of ['wind_speed_10m','wind_gusts_10m','visibility','precipitation'] as const) if(hour[key]!==null&&hour[key]!<0) hour[key]=null;
    const day=Array.isArray(hourly.is_day)?hourly.is_day[i]:null;hour.is_day=day===0||day===1?day:null;return [hour];
  }).map(h=>[h.time,h] as const)).values()].sort((a,b)=>a.time-b.time).slice(0,48);
  if(!hours.length) throw new Error(t("У відповіді немає актуального погодинного прогнозу."));
  return {hours,timezone};
}
// Approximate convective condensation level, not an observed ceiling or a cloud layer forecast.
export function cloudBase(temperature:number|null,dewPoint:number|null) {
  return temperature===null||dewPoint===null||!Number.isFinite(temperature)||!Number.isFinite(dewPoint)||dewPoint>temperature?null:Math.round(125*(temperature-dewPoint));
}
export function weatherConcerns(h:WeatherHour) {
  const concerns:string[]=[];
  if(h.wind_speed_10m!==null&&h.wind_speed_10m>=6) concerns.push(t("Вітер ≥ 6 м/с"));
  if(h.wind_gusts_10m!==null&&h.wind_gusts_10m>=10) concerns.push(t("Пориви ≥ 10 м/с"));
  if((h.precipitation!==null&&h.precipitation>0)||(h.precipitation_probability!==null&&h.precipitation_probability>=40)) concerns.push(t("Можливі опади"));
  if(h.visibility!==null&&h.visibility<3000) concerns.push(t("Видимість < 3 км"));
  if(h.weather_code!==null&&h.weather_code>=95) concerns.push(t("Прогноз грози"));
  if(weatherFields.some(key=>h[key]===null)) concerns.push(t("Частина даних відсутня"));
  return concerns;
}
