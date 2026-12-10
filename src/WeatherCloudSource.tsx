import {useEffect,useRef,useState} from 'react';
import {t} from './i18n';
import {parseTomorrowCloudForecast,tomorrowForecastUrl,type CloudForecast} from './weather-cloud-source';

export type AndroidWeatherSource={key:string;onSettings:()=>void};

export function WeatherCloudSource({latitude,longitude,offline,onForecast,android}:{
 latitude:number;longitude:number;offline:boolean;onForecast:(result:CloudForecast|undefined)=>void;android?:AndroidWeatherSource;
}){
 const [webKey,setWebKey]=useState('');
 const key=android?.key??webKey;
 const [state,setState]=useState<'idle'|'loading'|'ready'|'failed'|'credentials'|'limit'|'missing'>('idle');
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 async function load(){
  if(!key.trim()||offline||request.current)return;
  const controller=new AbortController();request.current=controller;setState('loading');onForecast(undefined);
  const timeout=window.setTimeout(()=>controller.abort(),10000);
  try{
   const response=await fetch(tomorrowForecastUrl(latitude,longitude,key.trim()),{
    signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',
   });
   if(response.status===401||response.status===403){setState('credentials');return;}
   if(response.status===429){setState('limit');return;}
   if(!response.ok){setState('failed');return;}
   try{
    const result=parseTomorrowCloudForecast(await response.json());
    if(!controller.signal.aborted){onForecast(result);setState('ready');}
   }catch{if(!controller.signal.aborted)setState('missing');}
  }catch{setState('failed');}
  finally{window.clearTimeout(timeout);request.current=null;}
 }
 const status=state!=='idle'&&<p role="status">{t({
   loading:'Отримуємо дані…',ready:'Дані Tomorrow.io додано до прогнозу.',
   failed:'Tomorrow.io недоступний. Прогноз Open-Meteo залишився.',
   credentials:'Tomorrow.io не прийняв API-ключ.',limit:'Досягнуто ліміт запитів Tomorrow.io.',
   missing:'Немає погодинних даних Tomorrow.io.',
  }[state])}</p>;
 if(android)return <section className="weather-method aw-cloud-source" aria-label={t('Друге джерело · Tomorrow.io')}>
  <strong>{t('Друге джерело · Tomorrow.io')}</strong>
  <p>{t(key?'Ключ задано на цей сеанс.':'Ключ не задано.')}</p>
  <p>{t('Запит надішле координати цього місця Tomorrow.io.')}</p>
  <div className="aw-cloud-source-actions">
   <button type="button" disabled={offline||!key||state==='loading'} onClick={()=>void load()}>{t('Завантажити прогноз основи хмар')}</button>
   <button type="button" onClick={android.onSettings}>{t('Джерела погоди')}</button>
  </div>
  {status}
 </section>;
 return <details className="weather-method aw-cloud-source">
  <summary>{t('Друге джерело · Tomorrow.io')}</summary>
  <p>{t('Використайте власний API-ключ. Натискання кнопки передасть координати цього місця Tomorrow.io. Ключ не зберігається.')}</p>
  <form onSubmit={event=>{event.preventDefault();void load();}}>
   <label>{t('API-ключ Tomorrow.io')}<input type="password" autoComplete="off" spellCheck={false} maxLength={256} value={webKey} onChange={event=>setWebKey(event.target.value)}/></label>
   <button disabled={offline||!key.trim()||state==='loading'} type="submit">{t('Завантажити прогноз основи хмар')}</button>
  </form>
  {status}
 </details>;
}
