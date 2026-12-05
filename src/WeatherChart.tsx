import {useState} from 'react';
import {cloudBase,type Forecast} from './weather';
import {t,locale} from './i18n';

export function WeatherChart({forecast,selected,onSelect}:{forecast:Forecast;selected:number;onSelect:(index:number)=>void}){
 const [period,setPeriod]=useState(12);
 const [layers,setLayers]=useState({cloud:true,wind:true,rain:true});
 const hours=forecast.hours.slice(0,period),index=Math.min(selected,hours.length-1),hour=hours[index];
 const bases=hours.map(h=>cloudBase(h.temperature_2m,h.dew_point_2m));
 const ceiling=Math.max(1000,...bases.map(value=>value??0));
 const windMax=Math.max(1,...hours.map(h=>h.wind_gusts_10m??h.wind_speed_10m??0));
 const x=(i:number)=>45+i/Math.max(1,hours.length-1)*310;
 const y=(value:number,max:number)=>210-value/max*140;
 const time=(value:number)=>new Intl.DateTimeFormat(locale,{timeZone:forecast.timezone,hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',hourCycle:'h23'}).format(value);
 const value=(number:number|null,unit:string)=>number===null?t('Немає даних'):number.toLocaleString(locale,{maximumFractionDigits:1})+' '+unit;
 return <section className="weather-unified">
  <div className="weather-tooltip" aria-live="polite">
   <strong>{time(hour.time)} · {value(hour.temperature_2m,'°C')}</strong>
   <strong>{t('Нижня межа хмар')} ≈ {value(bases[index],t('м'))}</strong>
   <small>{t('Вітер')} {value(hour.wind_speed_10m,t('м/с'))} · {t('Пориви')} {value(hour.wind_gusts_10m,t('м/с'))}</small>
   <small>{t('Опади')} {value(hour.precipitation_probability,'%')} · {value(hour.precipitation,t('мм'))}</small>
  </div>
  <div className="weather-shared-plot">
   <svg viewBox="0 0 370 240" role="img" aria-label={t('Прогноз за годинами')}>
    {[0,.5,1].map(ratio=><g key={ratio}><line x1="45" x2="355" y1={y(ceiling*ratio,ceiling)} y2={y(ceiling*ratio,ceiling)} className="plot-grid"/><text x="40" y={y(ceiling*ratio,ceiling)} textAnchor="end" className="plot-label">{Math.round(ceiling*ratio)} м</text></g>)}
    {hours.map((h,i)=>{
     const night=Number(new Intl.DateTimeFormat('en',{timeZone:forecast.timezone,hour:'2-digit',hourCycle:'h23'}).format(h.time));
     return night<6||night>=20?<rect key={h.time} x={x(i)-3} y="65" width={310/hours.length} height="145" fill="currentColor" opacity=".04"/>:null;
    })}
    {layers.rain&&hours.map((h,i)=>h.precipitation_probability===null?null:<rect key={h.time} x={x(i)-2} y={210-h.precipitation_probability*.35} width="4" height={Math.max(1,h.precipitation_probability*.35)} className="weather-rain"/>)}
    {hours.slice(1).map((h,j)=>{
     const i=j+1,b=bases[i],a=bases[i-1],old=hours[i-1].wind_speed_10m;
     return <g key={h.time}>
      {layers.cloud&&a!==null&&b!==null&&<line x1={x(i-1)} x2={x(i)} y1={y(a,ceiling)} y2={y(b,ceiling)} className="weather-cloud-line"/>}
      {layers.wind&&old!==null&&h.wind_speed_10m!==null&&<line x1={x(i-1)} x2={x(i)} y1={y(old,windMax)} y2={y(h.wind_speed_10m,windMax)} className="weather-wind-line"/>}
     </g>;
    })}
    <line x1={x(index)} x2={x(index)} y1="65" y2="210" className="plot-selection"/>
    <text x="45" y="232" className="plot-label">{time(hours[0].time)}</text><text x="355" y="232" textAnchor="end" className="plot-label">{time(hours[hours.length-1].time)}</text>
   </svg>
   <input type="range" min="0" max={hours.length-1} value={index} aria-label={t('Година прогнозу')} aria-valuetext={time(hour.time)} onChange={event=>onSelect(Number(event.target.value))}/>
  </div>
  <div className="actions">{(['cloud','wind','rain'] as const).map((key,i)=><button key={key} aria-pressed={layers[key]} onClick={()=>setLayers({...layers,[key]:!layers[key]})}>{t(['Хмари','Вітер','Опади'][i])}</button>)}</div>
  <div className="actions"><select aria-label={t('Період')} value={period} onChange={event=>{setPeriod(Number(event.target.value));onSelect(0);}}>{[6,12,24,48].map(n=><option key={n} value={n}>{n} {t('год')}</option>)}</select><button onClick={()=>onSelect(0)}>{t('Зараз')}</button></div>
  <small>{t('Висота хмар — оцінка LCL над землею. Вітер має окрему шкалу в м/с, опади — у %.')}</small>
 </section>;
}
