import {useEffect,useRef,type KeyboardEvent} from 'react';
import type {Forecast} from './weather';
import {cloudDisplay,cloudLabel,type CloudForecast} from './weather-cloud-source';
import {t,locale} from './i18n';

export function WeatherChart({forecast,supplement,selected,onSelect,sourceStatus}:{
 forecast:Forecast;supplement?:CloudForecast;selected:number;onSelect:(index:number)=>void;sourceStatus?:string;
}){
 const all=forecast.hours,index=Math.max(0,Math.min(selected,all.length-1)),hour=all[index];
 const rail=useRef<HTMLDivElement>(null);
 const focused=useRef<HTMLButtonElement|null>(null);
 const start=Math.min(Math.max(0,index-5),Math.max(0,all.length-12));
 const hours=all.slice(start,start+12);
 const cloud=hours.map(h=>cloudDisplay(h,supplement?.get(h.time)));
 const layer=cloud[index-start],model=cloud.map(c=>c.kind==='forecast'?c.height:null);
 const lcl=cloud.map(c=>c.kind==='lcl'?c.height:null);
 const max=Math.ceil(Math.max(500,...model.map(v=>v??0),...lcl.map(v=>v??0))/500)*500;
 const a=34,b=322,top=12,bottom=112;
 const first=hours[0].time,elapsed=Math.max(1,hours[hours.length-1].time-first);
 const x=(h:number)=>a+(hours[h].time-first)/elapsed*(b-a);
 const y=(m:number)=>bottom-(m/max)*(bottom-top);
 const dateTime=new Intl.DateTimeFormat(locale,{timeZone:forecast.timezone,day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const clock=new Intl.DateTimeFormat(locale,{timeZone:forecast.timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const day=new Intl.DateTimeFormat(locale,{timeZone:forecast.timezone,day:'numeric',month:'short'});
 const value=(v:number|null,unit:string)=>v===null?t('Немає даних'):v.toLocaleString(locale,{maximumFractionDigits:1})+unit;
 const pair=(left:number|null,leftUnit:string,right:number|null,rightUnit:string,separator:string)=>
  left===null&&right===null?t('Немає даних'):value(left,leftUnit)+separator+value(right,rightUnit);
 const shown=layer.kind==='forecast'?value(layer.height,' '+t('м')):
  layer.kind==='lcl'?'≈ '+value(layer.height,' '+t('м')):
  layer.kind==='fog'?t('Туман · див. видимість'):
  layer.kind==='clear'?t('Основи хмар немає'):t('Немає даних');

 useEffect(()=>{
  const node=rail.current,button=focused.current;
  if(!node||!button)return;
  const outer=node.getBoundingClientRect(),inner=button.getBoundingClientRect();
  if(inner.left<outer.left||inner.right>outer.right){
   node.scrollLeft+=inner.left-outer.left-(outer.width-inner.width)/2;
  }
 },[index,forecast]);

 function keyboard(e:KeyboardEvent){
  const i=({ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:all.length-1} as Record<string,number>)[e.key];
  if(i===undefined)return;
  e.preventDefault();const target=Math.max(0,Math.min(i,all.length-1));
  onSelect(target);
  rail.current?.querySelector<HTMLButtonElement>('[data-hour="'+target+'"]')?.focus({preventScroll:true});
 }
 function series(values:(number|null)[],name:string){
  return <g className={'aw-series aw-series--'+name}>{values.map((v,i)=>{
   if(v===null)return null;
   const prev=values[i-1],next=values[i+1];
   const join=i>0&&prev!=null&&hours[i].time-hours[i-1].time===3600000;
   const ahead=i+1<hours.length&&next!=null&&hours[i+1].time-hours[i].time===3600000;
   const dots=!join&&!ahead||start+i===index;
   return <g key={hours[i].time}>
    {join&&name==='cloud'&&<path className="aw-meteogram-area" d={`M${x(i-1)},${bottom} L${x(i-1)},${y(prev)} L${x(i)},${y(v)} L${x(i)},${bottom} Z`}/>}
    {join&&<line x1={x(i-1)} y1={y(prev)} x2={x(i)} y2={y(v)}/>}
    {dots&&<circle cx={x(i)} cy={y(v)} r={start+i===index?3:2}/>}
   </g>;
  })}</g>;
 }

 return <section className="aw-forecast" aria-label={t('Прогноз за годинами')}>
  <div className="aw-panel aw-meteogram">
   <div className="aw-forecast-head"><h2>{t('Прогноз за годинами')}</h2><span>{forecast.timezone}</span></div>
   <div className="aw-hour-rail" ref={rail} role="group" aria-label={t('Години прогнозу')} onKeyDown={keyboard}>
    {all.map((h,i)=><button type="button" key={h.time} data-hour={i} ref={i===index?focused:undefined}
      aria-label={dateTime.format(h.time)} aria-pressed={i===index} tabIndex={i===index?0:-1} onClick={()=>onSelect(i)}>
     <span>{clock.format(h.time)}</span><small>{day.format(h.time)}</small>
    </button>)}
   </div>
   <div className="aw-cloud-summary" aria-live="polite">
    <div><span>{cloudLabel(layer)}</span><strong>{shown}</strong></div>
    {(layer.kind==='forecast'||layer.kind==='lcl')&&<small>{t('Над землею')}</small>}
   </div>
   <svg className="aw-graph" viewBox="0 0 332 135" role="img" aria-label={t('Погодинний графік основи хмар')} onPointerUp={e=>{
    const box=e.currentTarget.getBoundingClientRect(),px=(e.clientX-box.left)/box.width*332;
    onSelect(start+hours.reduce((best,_,i)=>Math.abs(x(i)-px)<Math.abs(x(best)-px)?i:best,0));
   }}>
    {[0,.5,1].map(r=><g key={r}><line x1={a} x2={b} y1={y(max*r)} y2={y(max*r)} className="aw-gridline"/><text x={a-4} y={y(max*r)+3} textAnchor="end" className="aw-axis-label">{max*r}</text></g>)}
    {series(lcl,'lcl')}{series(model,'cloud')}
    <line x1={x(index-start)} x2={x(index-start)} y1={top} y2={bottom} className="aw-cursor"/>
    {[...new Set([0,Math.floor((hours.length-1)/2),hours.length-1])].map(i=><text key={i} x={x(i)} y="129" textAnchor={i===0?'start':i===hours.length-1?'end':'middle'} className="aw-axis-label">{clock.format(hours[i].time)}</text>)}
   </svg>
   <dl className="aw-hour-metrics" aria-label={t('Показники вибраної години')}>
    <div><dt>{t('Температура')}</dt><dd>{value(hour.temperature_2m,'°C')}</dd></div>
    <div><dt>{t('Вітер / пориви')}</dt><dd>{pair(hour.wind_speed_10m,'',hour.wind_gusts_10m,' '+t('м/с'),' / ')}</dd></div>
    <div><dt>{t('Опади')}</dt><dd>{pair(hour.precipitation_probability,'%',hour.precipitation,' '+t('мм'),' · ')}</dd></div>
    {(hour.weather_code===45||hour.weather_code===48)&&<div><dt>{t('Видимість')}</dt><dd>{value(hour.visibility===null?null:hour.visibility/1000,' '+t('км'))}</dd></div>}
   </dl>
   <details className="aw-meteogram-legend">
    <summary>{t('Вітер і опади за годинами')}</summary>
    <div className="aw-detail-table"><table>
     <thead><tr><th>{t('Час')}</th><th>{t('Вітер / пориви')}</th><th>{t('Опади')}</th></tr></thead>
     <tbody>{hours.map((h,i)=><tr key={h.time}>
      <td><button type="button" aria-pressed={start+i===index} onClick={()=>onSelect(start+i)}>{clock.format(h.time)}</button></td>
      <td>{pair(h.wind_speed_10m,'',h.wind_gusts_10m,' '+t('м/с'),' / ')}</td>
      <td>{pair(h.precipitation_probability,'%',h.precipitation,' '+t('мм'),' · ')}</td>
     </tr>)}</tbody>
    </table></div>
   </details>
   {sourceStatus&&<p className="aw-note" role="status">{sourceStatus}</p>}
   <details className="aw-meteogram-legend"><summary>{t('Як читати графік')}</summary>
    <p>{t('Суцільна: DWD ICON‑EU. Пунктир: оцінка LCL. Пропуск: немає значення для цієї години.')}</p>
   </details>
  </div>
 </section>;
}
