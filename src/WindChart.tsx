import {t,locale} from './i18n.ts';
import {useEffect,useRef,useState} from 'react';
import type {WeatherHour} from './weather';

export function WindChart({hours,selected,timezone,onSelect}:{hours:WeatherHour[];selected:number;timezone:string;onSelect:(i:number)=>void}) {
  const svg=useRef<SVGSVGElement>(null);
  const [width,setWidth]=useState(720);
  useEffect(()=>{const element=svg.current;if(!element)return;const observer=new ResizeObserver(entries=>{const size=entries[0]?.contentRect.width;if(size>0)setWidth(Math.max(240,size));});observer.observe(element);return ()=>observer.disconnect();},[]);
  const top=Math.max(5,Math.ceil(Math.max(...hours.flatMap(h=>[h.wind_speed_10m??0,h.wind_gusts_10m??0]))/5)*5);
  const x=(i:number)=>48+i/Math.max(1,hours.length-1)*(width-80);
  const y=(value:number)=>162-value/top*136;
  function path(key:'wind_speed_10m'|'wind_gusts_10m') {
    let drawing=false;
    return hours.map((h,i)=>{const v=h[key];if(v===null){drawing=false;return '';}const command=drawing?'L':'M';drawing=true;return `${command}${x(i)},${y(v)}`;}).join(' ');
  }
  const time=(t:number)=>new Intl.DateTimeFormat(locale,{timeZone:timezone,day:'2-digit',month:'2-digit',hour:'2-digit',hourCycle:'h23'}).format(t);
  return <section className="wind-chart surface" aria-label={t("Графік вітру та поривів")}><div className="heading"><h2>{t("Вітер і пориви · м/с на 10 м")}</h2><div className="wind-legend"><span>{t("Вітер")}</span><span>{t("Пориви")}</span></div></div>
    <svg ref={svg} viewBox={`0 0 ${width} 200`} role="img" aria-label={t("Погодинний вітер синім, пориви жовтим. Пропуски означають відсутність даних; точні значення доступні в таблиці.")}>
      {[0,.5,1].map(v=><g key={v}><line x1="48" x2={width-32} y1={y(top*v)} y2={y(top*v)} className="plot-grid"/><text x="38" y={y(top*v)+4} textAnchor="end" className="plot-label">{top*v}</text></g>)}
      <path d={path('wind_speed_10m')} className="wind-line"/><path d={path('wind_gusts_10m')} className="gust-line"/>
      <line x1={x(selected)} x2={x(selected)} y1="22" y2="162" className="plot-selection"/>
      {(['wind_speed_10m','wind_gusts_10m'] as const).map(key=>hours.map((h,i)=>h[key]===null?null:<circle key={key+i} cx={x(i)} cy={y(h[key]!)} r={i===selected?4:2} className={key==='wind_speed_10m'?'wind-point':'gust-point'}/>))}
      {(width<480?[0,hours.length-1]:[0,Math.floor((hours.length-1)/2),hours.length-1]).map((i,j)=><text key={j} x={x(i)} y="188" textAnchor={j===0?'start':i===hours.length-1?'end':'middle'} className="plot-label">{time(hours[i].time)}</text>)}
    </svg><label className="wind-slider">{t("Обрати годину на графіку ·")} {time(hours[selected].time)}<input type="range" min="0" max={hours.length-1} value={selected} onChange={e=>onSelect(Number(e.target.value))}/></label>
  </section>;
}
