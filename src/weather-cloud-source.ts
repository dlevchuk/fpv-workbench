import {t} from './i18n.ts';
import {cloudBase,type WeatherHour} from './weather.ts';

export type CloudHour={base:number|null;clear:boolean};
export type CloudForecast=ReadonlyMap<number,CloudHour>;
export type CloudDisplay={kind:'forecast'|'lcl';height:number}|{kind:'clear'|'fog'|'unknown'};

export function cloudDisplay(hour:WeatherHour,model?:CloudHour):CloudDisplay{
 if(model?.base!=null)return {kind:'forecast',height:model.base};
 if(hour.weather_code===45||hour.weather_code===48)return {kind:'fog'};
 if(model?.clear)return {kind:'clear'};
 if(hour.cloud_cover===0||hour.weather_code===0)return {kind:'clear'};
 const lcl=cloudBase(hour.temperature_2m,hour.dew_point_2m);
 return lcl===null?{kind:'unknown'}:{kind:'lcl',height:lcl};
}

export function cloudLabel(layer:CloudDisplay){
 switch(layer.kind){
  case 'forecast':return t('Основа хмар · DWD ICON‑EU');
  case 'lcl':return t('Рівень конденсації · LCL');
  case 'fog':return t('Туман за прогнозом Open-Meteo');
  case 'clear':return t('Ясно за прогнозом');
  case 'unknown':return t('Основа хмар: немає даних');
 }
}

// The same static file serves every location. Coordinates never enter its URL.
export const ceilingFeedPath='/weather/ceiling-ua.json';
export function ceilingFeedUrl(configured:string|undefined,origin:string){
 const url=new URL(configured||ceilingFeedPath,origin);
 if(url.username||url.password||url.search||url.hash||(!['https:','http:'].includes(url.protocol))
  ||(url.protocol==='http:'&&!['127.0.0.1','localhost'].includes(url.hostname)))throw new Error('Invalid ceiling feed URL');
 return url;
}
export function ceilingCoverage(lat:number,lon:number){
 return Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=44&&lat<=53&&lon>=22&&lon<=41;
}

export function parseCeilingFeed(input:unknown,lat:number,lon:number,now=Date.now()):CloudForecast{
 const bad=()=>new Error(t('Немає свіжих даних DWD.'));
 if(!ceilingCoverage(lat,lon)||!input||typeof input!=='object')throw bad();
 const {version,run,grid,frames}=input as {version?:unknown;run?:unknown;grid?:unknown;frames?:unknown};
 const hour=3600;
 if(version!==1||typeof run!=='number'||!Number.isSafeInteger(run)||run%(3*hour)!==0
  ||run*1000>now||now-run*1000>12*hour*1000
  ||!Array.isArray(grid)||grid.length!==5||!grid.every((x,i)=>x===[44,22,0.1,91,191][i])
  ||!Array.isArray(frames)||frames.length>79)throw bad();
 const idx=Math.round((lat-44)*10)*191+Math.round((lon-22)*10);
 const forecast=new Map<number,CloudHour>();
 let last=-1;
 for(const frame of frames){
  if(!Array.isArray(frame)||frame.length!==2)throw bad();
  const [time,cells]=frame;
  if(!Number.isSafeInteger(time)||time%hour!==0||time<run||time>run+78*hour||time<=last
    ||!Array.isArray(cells)||cells.length!==91*191)throw bad();
  const base=cells[idx];last=time;
  if(!Number.isInteger(base)||base < -1||base>=15990)throw bad();
  if(base>=0&&time>=Math.floor(now/(hour*1000))*hour)forecast.set(time*1000,{base,clear:false});
 }
 return forecast;
}

export async function fetchCeiling(lat:number,lon:number,signal:AbortSignal){
 const env=(import.meta as ImportMeta&{env?:Record<string,string|undefined>}).env;
 const url=ceilingFeedUrl(env?.VITE_QUADLOG_CEILING_FEED,window.location.href);
 const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
 if(!response.ok||Number(response.headers.get('content-length'))>8_000_000)throw new Error('Ceiling feed unavailable');
 const text=await response.text();
 if(text.length>8_000_000)throw new Error('Ceiling feed too large');
 return parseCeilingFeed(JSON.parse(text),lat,lon);
}
