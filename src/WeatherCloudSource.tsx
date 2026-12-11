import {useEffect,useRef,useState} from 'react';
import {t} from './i18n';
import {ceilingCoverage,fetchCeiling,type CloudForecast} from './weather-cloud-source';

export function WeatherCloudSource({latitude,longitude,offline,onForecast}:{
 latitude:number;longitude:number;offline:boolean;onForecast:(result:CloudForecast)=>void;
}){
 const covered=ceilingCoverage(latitude,longitude);
 const [state,setState]=useState<'idle'|'loading'|'ready'|'failed'|'missing'>('idle');
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>{request.current?.abort();request.current=null;},[]);
 async function load(){
  if(!covered||offline||request.current)return;
  const controller=new AbortController();request.current=controller;setState('loading');
  const timeout=window.setTimeout(()=>controller.abort(),10000);
  try{
   const result=await fetchCeiling(latitude,longitude,controller.signal);
   if(!controller.signal.aborted){onForecast(result);setState(result.size?'ready':'missing');}
  }catch{if(request.current===controller)setState('failed');}
  finally{window.clearTimeout(timeout);if(request.current===controller)request.current=null;}
 }
 return <section className="weather-method aw-cloud-source" aria-label={t('Основа хмар · DWD ICON‑EU')}>
  <strong>{t('Основа хмар · DWD ICON‑EU')}</strong>
  {covered?<button type="button" disabled={offline||state==='loading'} onClick={()=>void load()}>{t('Завантажити прогноз основи хмар')}</button>
   :<p>{t('Прогноз основи хмар доступний для України та сусідніх районів.')}</p>}
  {state!=='idle'&&<p role="status">{t({
   loading:'Отримуємо дані…',ready:'Прогноз основи хмар додано.',
   failed:'Немає свіжих даних DWD. Основний прогноз доступний.',
   missing:'На доступні години немає значення висоти від DWD.',
  }[state])}</p>}
 </section>;
}
