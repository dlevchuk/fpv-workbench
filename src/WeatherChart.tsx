import {useState} from 'react';
import {cloudBase,type Forecast} from './weather';
import {t,locale} from './i18n';

const windows=[6,12,24,48] as const;
const lanes=[
 {key:'cloud',title:'Оцінка основи хмар (LCL)',unit:'м',top:24,bottom:134},
 {key:'wind',title:'Вітер / пориви на 10 м',unit:'м/с',top:165,bottom:209},
 {key:'rain',title:'Імовірність опадів',unit:'%',top:240,bottom:284},
] as const;
const start=37,end=348;
const roundUp=(value:number,step:number)=>Math.ceil(value/step)*step;

export function WeatherChart({forecast,selected,onSelect}:{forecast:Forecast;selected:number;onSelect:(index:number)=>void}){
 const [period,setPeriod]=useState<number>(12);
 const [layers,setLayers]=useState({cloud:true,wind:true,rain:true});
 const startTime=forecast.hours[0].time;
 const hours=forecast.hours.filter(h=>h.time<startTime+period*3600000);
 const index=Math.min(selected,hours.length-1), hour=hours[index];
 const bases=hours.map(h=>cloudBase(h.temperature_2m,h.dew_point_2m));
 const winds=hours.map(h=>h.wind_speed_10m), gusts=hours.map(h=>h.wind_gusts_10m);
 const rains=hours.map(h=>h.precipitation_probability);
 const ceilings=[roundUp(Math.max(500,...bases.map(v=>v??0)),500),roundUp(Math.max(2,...[...winds,...gusts].map(v=>v??0)),2),100];
 const elapsed=Math.max(1,hours[hours.length-1].time-startTime);
 const x=(i:number)=>start+(hours[i].time-startTime)/elapsed*(end-start);
 const y=(value:number,lane:number)=>lanes[lane].bottom-value/ceilings[lane]*(lanes[lane].bottom-lanes[lane].top);
 const clock=new Intl.DateTimeFormat(locale,{timeZone:forecast.timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const dateTime=new Intl.DateTimeFormat(locale,{timeZone:forecast.timezone,day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const value=(number:number|null,unit:string)=>number===null?t('Немає даних'):number.toLocaleString(locale,{maximumFractionDigits:1})+(unit==='%'?'%':' '+unit);
 const series=(values:(number|null)[],lane:number,name:string)=><g className={'aw-series aw-series--'+name}>
  {values.map((v,i)=>{
    if(v===null)return null;
    const prev=values[i-1];
    return i>0&&prev!==null&&hours[i].time-hours[i-1].time===3600000?<line key={i} x1={x(i-1)} y1={y(prev,lane)} x2={x(i)} y2={y(v,lane)}/>:<circle key={i} cx={x(i)} cy={y(v,lane)} r="1.8"/>;
  })}
  {values[index]!==null&&<circle className="aw-point" cx={x(index)} cy={y(values[index],lane)} r="3"/>}
 </g>;
 const cloudValue=bases[index]===null?value(null,t('м')):'≈ '+value(bases[index],t('м'));
 const metrics=[
  {title:t('Вітер / пориви'),value:[value(winds[index],t('м/с')),value(gusts[index],t('м/с'))].join(' / '),type:'wind'},
  {title:t('Імовірність опадів'),value:value(rains[index],'%'),type:'rain'},
  {title:t('Опади за годину'),value:value(hour.precipitation,t('мм')),type:'rain'},
 ];
 return <section className="aw-forecast" aria-label={t('Прогноз за годинами')}>
  <div className="aw-panel">
   <div className="aw-forecast-head"><h2>{t('Прогноз за годинами')}</h2><span>{forecast.timezone}</span></div>
   <div className="aw-period" role="group" aria-label={t('Період')}>{windows.map(n=><button key={n} aria-pressed={period===n} onClick={()=>{setPeriod(n);onSelect(Math.min(selected,forecast.hours.filter(h=>h.time<startTime+n*3600000).length-1));}}>{n} {t('год')}</button>)}</div>
   <div className="aw-layer-controls" role="group" aria-label={t('Шари прогнозу')}>{lanes.map(({key},i)=><button key={key} className={'aw-layer aw-layer--'+key} aria-pressed={layers[key]} onClick={()=>setLayers({...layers,[key]:!layers[key]})}>{t(['Хмари','Вітер','Опади'][i])}</button>)}</div>
   <div className="aw-cloud-summary" aria-live="polite">
    <div><span>{t('Оцінка основи хмар (LCL)')}</span><strong>{cloudValue}</strong></div>
    <small>{dateTime.format(hour.time)}<br/>{t('Над землею')}</small>
   </div>
   <svg className="aw-graph" viewBox="0 0 360 307" role="img" aria-label={t('Єдина шкала часу: оцінка LCL у метрах, вітер у м/с, імовірність опадів у відсотках.')} onPointerDown={event=>{
    const box=event.currentTarget.getBoundingClientRect();
    const point=(event.clientX-box.left)/box.width*360;
    const closest=hours.reduce((best,_,i)=>Math.abs(x(i)-point)<Math.abs(x(best)-point)?i:best,0);
    onSelect(closest);
   }}>
    {lanes.map((lane,i)=><g key={lane.key} className={'aw-lane aw-layer--'+lane.key}>
      {i===0&&<rect x={start} y={lane.top} width={end-start} height={lane.bottom-lane.top} className="aw-cloud-background"/>}
      <text x={start} y={lane.top-11} className="aw-lane-title">{t(lane.title)} · {t(lane.unit)}</text>
      {[0,.5,1].map(ratio=><g key={ratio}><line x1={start} x2={end} y1={y(ceilings[i]*ratio,i)} y2={y(ceilings[i]*ratio,i)} className="aw-gridline"/><text x={start-5} y={y(ceilings[i]*ratio,i)+3} textAnchor="end" className="aw-axis-label">{ceilings[i]*ratio}</text></g>)}
      {!layers[lane.key]&&<text x={(start+end)/2} y={(lane.top+lane.bottom)/2-7} textAnchor="middle" className="aw-axis-label">{t('Шар приховано')}</text>}
      {layers[lane.key]&&!(i===0?bases:i===1?[...winds,...gusts]:rains).some(v=>v!==null)&&<text x={(start+end)/2} y={(lane.top+lane.bottom)/2-7} textAnchor="middle" className="aw-axis-label">{t('Немає даних')}</text>}
    </g>)}
    {layers.cloud&&series(bases,0,'cloud')}
    {layers.wind&&<>{series(winds,1,'wind')}{series(gusts,1,'gust')}</>}
    {layers.rain&&rains.map((v,i)=>v===null?null:<rect key={i} x={x(i)-2} y={Math.min(lanes[2].bottom-1,y(v,2))} width="4" height={Math.max(1,lanes[2].bottom-y(v,2))} rx="1" className="aw-rain"/>)}
    <line x1={x(index)} x2={x(index)} y1={lanes[0].top} y2={lanes[2].bottom} className="aw-cursor"/>
    {Array.from(new Set([0,Math.round((hours.length-1)/3),Math.round((hours.length-1)*2/3),hours.length-1])).map(i=><text key={i} x={x(i)} y="302" textAnchor={i===0?'start':i===hours.length-1?'end':'middle'} className="aw-axis-label">{clock.format(hours[i].time)}</text>)}
   </svg>
   <div className="aw-time-control"><input type="range" min="0" max={hours.length-1} value={index} aria-label={t('Година прогнозу')} aria-valuetext={dateTime.format(hour.time)} onChange={event=>onSelect(Number(event.target.value))}/><button onClick={()=>onSelect(0)}>{t('Початок')}</button></div>
  </div>
  <div className="aw-selection" aria-live="polite">
   <h3>{dateTime.format(hour.time)} <span>· {value(hour.temperature_2m,'°C')}</span></h3>
   <dl>{metrics.map(metric=><div key={metric.title} className={'aw-layer--'+metric.type}><dt>{metric.title}</dt><dd>{metric.value}</dd></div>)}</dl>
  </div>
   <p className="aw-note">{t('LCL — оцінка, а не виміряна висота хмар. Пунктир — пориви. Пропуски на графіку означають, що даних немає.')}</p>
 </section>;
}
