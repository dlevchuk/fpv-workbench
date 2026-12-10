import {t} from './i18n.ts';
import {cloudBase,type WeatherHour} from './weather.ts';

export type CloudHour={base:number|null;clear:boolean};
export type CloudForecast=ReadonlyMap<number,CloudHour>;
export type CloudDisplay={kind:'forecast'|'lcl';height:number}|{kind:'clear'|'fog'|'unknown'};

export function cloudDisplay(hour:WeatherHour,model?:CloudHour):CloudDisplay{
 if(hour.weather_code===45||hour.weather_code===48)return {kind:'fog'};
 if(model?.clear)return {kind:'clear'};
 if(model?.base!=null)return {kind:'forecast',height:model.base};
 if(hour.cloud_cover===0||hour.weather_code===0)return {kind:'clear'};
 const lcl=cloudBase(hour.temperature_2m,hour.dew_point_2m);
 return lcl===null?{kind:'unknown'}:{kind:'lcl',height:lcl};
}

export function cloudLabel(layer:CloudDisplay){
 switch(layer.kind){
  case 'forecast':return t('Основа хмар · Tomorrow.io');
  case 'lcl':return t('Рівень конденсації · LCL');
  case 'fog':return t('Туман за прогнозом Open-Meteo');
  case 'clear':return t('Ясно за прогнозом');
  case 'unknown':return t('Основа хмар: немає даних');
 }
}

export function tomorrowForecastUrl(latitude:number,longitude:number,key:string){
 const url=new URL('https://api.tomorrow.io/v4/weather/forecast');
 url.search=new URLSearchParams({location:`${latitude},${longitude}`,timesteps:'1h',units:'metric',apikey:key}).toString();
 return url;
}

export function parseTomorrowCloudForecast(input:unknown):CloudForecast{
 const hourly=(input as {timelines?:{hourly?:unknown}}|null)?.timelines?.hourly;
 if(!Array.isArray(hourly)||hourly.length>240)throw new Error(t('Немає погодинних даних Tomorrow.io.'));
 const forecast=new Map<number,CloudHour>();
 for(const item of hourly){
  const time=typeof item?.time==='string'&&/Z$|[+-]\d\d:\d\d$/.test(item.time)?Date.parse(item.time):NaN;
  if(!Number.isFinite(time)||time%3600000!==0||!item?.values)continue;
  const {cloudBase:km,cloudCover}=item.values;
  const clear=cloudCover===0;
  const base=!clear&&typeof km==='number'&&Number.isFinite(km)&&km>=0&&km<=25?Math.round(km*1000):null;
  if(base!==null||clear)forecast.set(time,{base,clear});
 }
 if(!forecast.size)throw new Error(t('Немає погодинних даних Tomorrow.io.'));
 return forecast;
}
