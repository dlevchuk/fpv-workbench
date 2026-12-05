import {useState} from 'react';
import {t} from './i18n';
import {formatFlightDuration} from './inventory-store';
import {buildFlightTimeline} from './insights';

type Point = ReturnType<typeof buildFlightTimeline>['points'][number];

export function AndroidFlightChart({points,displayDay}:{points:Point[];displayDay:(day:string)=>string}) {
 const [selectedDay,setSelectedDay]=useState('');
 if(!points.length)return null;
 const index=points.findIndex(point=>point.date===selectedDay);
 const selected=index===-1?points.length-1:index;
 const day=points[selected];
 const width=300, height=80, step=width/points.length;
 const max=points.reduce((peak,point)=>Math.max(peak,point.seconds),1);
 return <figure className="android-flight-chart" aria-label={t('Графік нальоту')}>
  <div className="android-flight-plot">
   <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
    {points.map((point,i)=>{
     const size=Math.max(1,point.seconds/max*height);
     return <rect key={point.date} x={(i+.15)*step} y={height-size} width={step*.7} height={size} className={i===selected?'selected':undefined}/>;
    })}
   </svg>
   <input type="range" min={0} max={Math.max(1,points.length-1)} value={selected} disabled={points.length===1}
    aria-label={t('День польотів')} aria-valuetext={displayDay(day.date)}
    onChange={event=>setSelectedDay(points[Number(event.target.value)].date)}/>
  </div>
  {points.length>1&&<div className="android-flight-axis" aria-hidden="true"><small>{displayDay(points[0].date)}</small><small>{displayDay(points[points.length-1].date)}</small></div>}
  <figcaption aria-live="polite">{displayDay(day.date)} · {formatFlightDuration(day.seconds)} · {t('Польотів:')} {day.count}</figcaption>
 </figure>;
}
