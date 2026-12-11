import {useState} from 'react';
import {buildBoardHistory,type BoardHistoryKind} from './board-history';
import {droneStatuses,formatFlightDuration,type Drone} from './inventory-store';
import {Icon,type IconName} from './Icon';
import {locale,t} from './i18n.ts';
import {chooseAction} from './AndroidDialogs';
import './android-board-history.css';

const kindLabels:Record<BoardHistoryKind,string>={flight:'Польоти',note:'Примітки',snapshot:'Конфігурації',status:'Статуси'};
const eventLabels:Record<BoardHistoryKind,string>={flight:'Запис польоту',note:'Примітка',snapshot:'Конфігурація',status:'Зміна статусу'};
const icons:Record<BoardHistoryKind,IconName>={flight:'clock',note:'note',snapshot:'file',status:'inventory'};
const filters=['all','flight','note','snapshot','status'] as const;
type Filter=typeof filters[number];
const filterLabel=(id:Filter)=>t(id==='all'?'Усі':kindLabels[id]);

export function BoardHistory({drone}:{drone:Drone}){
 const [filter,setFilter]=useState<Filter>('all');
 async function pickFilter(){
  const selected=await chooseAction({
   title:t('Фільтр історії'),currentValue:filter,
   choices:filters.map(value=>({value,label:filterLabel(value)})),
  });
  const next=filters.find(value=>value===selected);
  if(next)setFilter(next);
 }
 const entries=buildBoardHistory(drone).filter(event=>filter==='all'||event.kind===filter);
 const byDay=new Map<string|null,typeof entries>();
 for(const entry of entries){
  const current=byDay.get(entry.day);
  if(current)current.push(entry);else byDay.set(entry.day,[entry]);
 }
 return <section className="board-history" aria-label={t('Історія борта')}>
  <button type="button" className="board-history-filter" aria-haspopup="dialog" onClick={()=>void pickFilter()}>
   {t('Тип: {0}',[filterLabel(filter)])}<Icon name="chevron"/>
  </button>
  {!entries.length&&<p>{t(filter==='all'?'Історія цього борта поки порожня.':'У цій категорії записів немає.')}</p>}
  {[...byDay].map(([day,events])=><section key={day??'unknown'} className="board-history-day">
   <h2>{day?<time dateTime={day}>{new Date(day+'T12:00:00').toLocaleDateString(locale,{day:'numeric',month:'long',year:'numeric'})}</time>:t('Дата невідома')}</h2>
   <ul>{events.map(event=><li key={event.id}>
    <span className="board-history-icon"><Icon name={icons[event.kind]}/></span>
    <div className="board-history-text">
     <small>{t(eventLabels[event.kind])}{event.time&&<> · <time dateTime={event.time}>{new Date(event.time).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})}</time></>}</small>
     {event.kind==='flight'&&<><strong>{formatFlightDuration(event.durationSeconds)}</strong>{event.notes&&<p>{event.notes}</p>}</>}
     {event.kind==='note'&&<><strong>{event.title}</strong>{event.body&&<p>{event.body}</p>}</>}
     {event.kind==='snapshot'&&<><strong>{event.title}</strong>{event.verified&&<span className="board-history-verified">{t('Перевірено')}</span>}</>}
     {event.kind==='status'&&<strong>{t('Зі статусу «{0}» на «{1}»',[droneStatuses[event.from],droneStatuses[event.to]])}</strong>}
    </div>
   </li>)}</ul>
  </section>)}
 </section>;
}
