import {locale,t} from './i18n.ts';
import {formatFlightDuration} from './inventory-store';
import {journalMonthToDate} from './journal-month.ts';

export function JournalMonthSummary({today,records}:{today:string;records:readonly {date?:string|null;durationSeconds:number}[]}){
 const {days,seconds,count}=journalMonthToDate(records,today);
 const peak=Math.max(1,...days.map(day=>day.seconds));
 const local=(day:string)=>new Date(day+'T12:00:00');
 const dateLabel=new Intl.DateTimeFormat(locale,{day:'numeric',month:'long'});
 return <section className="journal-month-summary" aria-labelledby="journal-month-heading">
  <div className="journal-month-heading">
   <h2 id="journal-month-heading">{t('Цього місяця')}</h2>
   <strong>{formatFlightDuration(seconds)}</strong>
  </div>
  <p className="caption">{t('Записів цього місяця: {0}',[count])}</p>
  {count>0&&<><ol role="list" className="journal-month-bars" aria-label={t('Наліт за днями цього місяця')}>
   {days.map(day=><li key={day.date} aria-label={dateLabel.format(local(day.date))+': '+formatFlightDuration(day.seconds)} data-active={day.count>0}>
    <span aria-hidden="true" style={{blockSize:day.count?Math.max(12,day.seconds/peak*100)+'%':'2px'}}/>
   </li>)}
  </ol>
  <div className="journal-month-axis" aria-hidden="true"><span>1</span>{days.length>1&&<span>{days.length}</span>}</div></>}
 </section>;
}
