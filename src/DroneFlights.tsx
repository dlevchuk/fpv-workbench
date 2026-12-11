import {CompactNoteField} from './CompactNoteField';
import {chooseAction,confirmAction} from './AndroidDialogs';
import {EditorForm} from './EditorForm';
import {t,locale,currentLanguage} from './i18n.ts';
import {isMobile,useAndroidBackGuard} from './android';
import { useId, useState, type FormEvent } from 'react';
import { Icon } from './Icon';
import { buildFlightTimeline, flightPeriodStats } from './insights';
import { AndroidFlightChart } from './AndroidFlightChart';
import { FlightTimeline } from './FlightTimeline';
import { flightStats, formatFlightDuration, formatFlightTime, removeDroneFlight, saveDroneFlight, type Drone, type DroneFlight } from './inventory-store';

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
function daysBefore(day:string,days:number) {
  const date=new Date(day+'T00:00:00Z');
  date.setUTCDate(date.getUTCDate()-days);
  return date.toISOString().slice(0,10);
}
const displayDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(locale);
type Props = { active?:boolean; drone: Drone; drones: Drone[]; onChange: (drones: Drone[]) => Promise<boolean>; compact?: boolean; onClose?:(saved?:boolean)=>void; onChooseOther?:()=>void };
export function DroneFlights({ drone, drones, onChange, compact=false, onClose, onChooseOther, active=true }: Props) {
  const [open, setOpen] = useState(compact);
  const [editing, setEditing] = useState<string | undefined>();
  const [day, setDay] = useState(today);
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('0');
  const [notes, setNotes] = useState('');
  const [wentWell,setWentWell]=useState(''), [nextTime,setNextTime]=useState('');
  const [reflectionOpen,setReflectionOpen]=useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const [period,setPeriod]=useState('all');
  const [from,setFrom]=useState(()=>daysBefore(today(),6));
  const [to,setTo]=useState(today);
  const [periodOpen,setPeriodOpen]=useState(false);
  const periodDescriptionId=useId();
  const periodChoices=[{value:'all',label:t('Усі')},{value:'7',label:t('7 днів')},{value:'30',label:t('30 днів')},{value:'custom',label:t('Власний період')}];
  async function choosePeriod(){
    const next=await chooseAction({title:t('Період'),choices:periodChoices,currentValue:period});
    if(next!==null){setPeriod(next);setPeriodOpen(next==='custom');}
  }
  const original=drone.flights.find(flight=>flight.id===editing);
  const changed=day!==(original?.date??today())||minutes!==(original?String(Math.floor(original.durationSeconds/60)):'')||
    seconds!==(original?String(original.durationSeconds%60):'0')||notes!==(original?.notes??'')
    ||wentWell!==(original?.reflection?.wentWell??'')||nextTime!==(original?.reflection?.nextTime??'');
  async function close(){
    if(changed&&!await confirmAction({title:t("Відхилити зміни?"),message:t("Скасувати незбережені зміни польоту?"),confirmLabel:t("Відхилити зміни"),destructive:true}))return false;
    setOpen(false);setError('');onClose?.();return true;
  }
  useAndroidBackGuard(active,()=>{
    if(open)return close();
    if(periodOpen){setPeriodOpen(false);return true;}
  });
  const stats = flightStats(drone.flights);
  const periods = flightPeriodStats(drone.flights,today());
  const ordered = [...drone.flights].reverse().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  function showForm(flight?: DroneFlight) {
    setEditing(flight?.id); setDay(flight?.date ?? today());
    setMinutes(flight ? String(Math.floor(flight.durationSeconds / 60)) : '');
    setSeconds(flight ? String(flight.durationSeconds % 60) : '0'); setNotes(flight?.notes ?? '');
    setWentWell(flight?.reflection?.wentWell??'');setNextTime(flight?.reflection?.nextTime??'');
    setReflectionOpen(Boolean(flight?.reflection));
    setError(''); setMessage(''); setOpen(true);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const m = Number(minutes), s = Number(seconds);
      if (!minutes || !seconds || !Number.isInteger(m) || m < 0 || !Number.isInteger(s) || s < 0 || s > 59) throw new Error(t("Вкажіть цілі хвилини та секунди від 0 до 59."));
      if (await onChange(saveDroneFlight(drones, drone.id, { date: day, durationSeconds: m * 60 + s, notes, reflection:{wentWell,nextTime} }, editing))) {
        setOpen(false); onClose?.(true); setMessage(editing ? t("Політ оновлено. Наліт перераховано.") : t("Політ додано. Наліт оновлено."));
      }else setError(t('Не вдалося зберегти політ.'));
    } catch (e) { setError(e instanceof Error ? e.message : t("Не вдалося зберегти політ.")); }
  }
  async function remove(flight: DroneFlight) {
    if (!await confirmAction({title:t("Видалити політ"),message:t("Видалити політ за {0} тривалістю {1}? Його час буде віднято від сумарного нальоту.",[displayDay(flight.date),formatFlightTime(flight.durationSeconds)]),confirmLabel:t("Видалити"),destructive:true})) return;
    try {
      if (await onChange(removeDroneFlight(drones, drone.id, flight.id))) { setOpen(false); setError(''); setMessage(t("Політ видалено. Наліт перераховано.")); }
    } catch (e) { setError(e instanceof Error ? e.message : t("Не вдалося видалити політ.")); }
  }
  const fromDay=period==='custom'?from:daysBefore(today(),Number(period==='all'?1:period)-1);
  const toDay=period==='custom'?to:today();
  const visible=period==='all'?ordered:ordered.filter(flight=>flight.date>=fromDay&&flight.date<=toDay);
  const points=isMobile&&!compact?buildFlightTimeline(visible,Infinity).points:[];
  const flightsByDay=new Map<string,DroneFlight[]>();
  if(isMobile&&!compact)for(const flight of visible){
    const group=flightsByDay.get(flight.date);
    if(group)group.push(flight);
    else flightsByDay.set(flight.date,[flight]);
  }
  const repeat=()=>{setMinutes(String(Math.floor(ordered[0].durationSeconds/60)));setSeconds(String(ordered[0].durationSeconds%60));};
  if(isMobile)return <section className="android-flights">
    {!compact&&<>
      <header className="android-screen-heading">
        <div><h1>{t('Польоти')}</h1><small>{drone.name}</small></div>
        <button type="button" aria-haspopup="dialog" aria-label={t('Період')} aria-describedby={periodDescriptionId} onClick={()=>void choosePeriod()}>{t('Період')}: <span id={periodDescriptionId}>{periodChoices.find(choice=>choice.value===period)?.label}</span></button>
      </header>
      {periodOpen&&period==='custom'&&<div className="surface android-filter-fields">
        <label>{t('Від')}<input type="date" value={from} max={to} onChange={event=>{const day=event.target.value;if(day&&day<=to)setFrom(day);}}/></label>
        <label>{t('До')}<input type="date" value={to} min={from} onChange={event=>{const day=event.target.value;if(day&&day>=from)setTo(day);}}/></label>
        <button type="button" onClick={()=>setPeriodOpen(false)}>{t('Готово')}</button>
      </div>}
      <div className="android-flight-summary">
        <strong>{formatFlightDuration(stats.totalSeconds)}</strong><small>{t('Увесь наліт')}</small>
        <small>{t('Цей тиждень')}: {formatFlightDuration(periods.week.seconds)} · {t('Цей місяць')}: {formatFlightDuration(periods.month.seconds)}</small>
      </div>
      <AndroidFlightChart points={points} displayDay={displayDay}/>
      {[...flightsByDay].map(([date,group])=><section key={date} className="android-flight-group">
        <h2>{displayDay(date)} · {t('Польотів:')} {group.length} · {formatFlightDuration(flightStats(group).totalSeconds)}</h2>
        <div className="android-row-group">{group.map(flight=><button key={flight.id} type="button" className="android-list-link" onClick={()=>showForm(flight)}>
          <span><strong>{formatFlightDuration(flight.durationSeconds)}</strong>{flight.notes&&<small>{flight.notes}</small>}</span><Icon name="chevron"/>
        </button>)}</div>
      </section>)}
      {!visible.length&&<p>{ordered.length?t('За цей період польотів немає'):t('Польотів ще немає')}</p>}
      {!visible.length&&period!=='all'&&<button type="button" onClick={()=>setPeriod('all')}>{t('Скинути період')}</button>}
      <div className="android-screen-action"><button className="primary" type="button" onClick={()=>showForm()}>{t('+ Політ')}</button></div>
    </>}
    {!open&&error&&<p className="warning" role="alert">{error}</p>}
    {message&&<p className="save-message" role="status">{message}</p>}
    {open&&<EditorForm onRequestClose={close} className="full-screen-form android-stage-form" onSubmit={save} aria-label={editing?t('Редагувати політ'):t('Запис польоту')}>
      <h1>{editing?t('Редагувати політ'):t('Запис польоту')}</h1>
      <small>{drone.name}</small>
      {error&&<p className="warning" role="alert">{error}</p>}
      <div className="android-duration-fields">
        <label>{t('Хвилини')}<input type="number" inputMode="numeric" min="0" max="1440" step="1" required value={minutes} onChange={event=>setMinutes(event.target.value)}/></label>
        <label>{t('Секунди')}<input type="number" inputMode="numeric" min="0" max="59" step="1" required value={seconds} onChange={event=>setSeconds(event.target.value)}/></label>
      </div>
      {!editing&&ordered.length>0&&<button type="button" className="android-text-action" onClick={repeat}>{t('Як минулого разу')}</button>}
      <label>{t('Дата')}<input type="date" required value={day} onChange={event=>setDay(event.target.value)}/></label>
      {onChooseOther&&<button type="button" className="android-text-action" onClick={async()=>{if(await close())onChooseOther();}}>{t('Обрати інший борт')}</button>}
      <CompactNoteField label={t('Примітка (необов’язково)')} maxLength={8000} value={notes} onChange={event=>setNotes(event.target.value)}/>
      <button type="button" className="android-text-action" aria-expanded={reflectionOpen} onClick={()=>setReflectionOpen(!reflectionOpen)}>{currentLanguage==='en'?'Flight reflection (optional)':'Підсумок польоту (необов’язково)'}</button>
      {reflectionOpen&&<>
        <CompactNoteField label={currentLanguage==='en'?'What went well':'Що вийшло'} maxLength={2000} value={wentWell} onChange={e=>setWentWell(e.target.value)}/>
        <CompactNoteField label={currentLanguage==='en'?'What to try next time':'Що спробувати наступного разу'} maxLength={2000} value={nextTime} onChange={e=>setNextTime(e.target.value)}/>
      </>}
      {original&&<button className="danger-action" type="button" onClick={()=>void remove(original)}>{t('Видалити політ')}</button>}
      <div className="actions"><button className="primary" type="submit">{t('Зберегти')}</button><button type="button" onClick={close}>{t('Скасувати')}</button></div>
    </EditorForm>}
  </section>;
  return <section aria-label={t("Наліт дрона")} className="drone-flights">
    <div className="heading"><div><h2><Icon name="clock"/>{compact ? t("Додати політ · {0}",[drone.name]) : t("Наліт і журнал польотів")}</h2><p className="caption">{t("Додавайте фактичну тривалість польотів вручну. Час підсумовується для цієї моделі.")}</p></div>{!compact&&<button className="primary" disabled={open} onClick={() => showForm()}><Icon name="plus"/>{t("Додати політ")}</button>}</div>
    {!compact&&<><div className="flight-stats"><div><span>{t("Сумарний наліт · год:хв:с")}</span><strong>{formatFlightTime(stats.totalSeconds)}</strong></div><div><span>{t("Польотів")}</span><strong>{stats.count}</strong></div><div><span>{t("Останній політ")}</span><strong>{stats.lastDate ? displayDay(stats.lastDate) : '—'}</strong></div></div>
    <div className="period-stats"><div><span>{t("Цей тиждень · з понеділка")}</span><strong>{formatFlightTime(periods.week.seconds)}</strong><small>{periods.week.count} {t("польотів")}</small></div><div><span>{t("Цей місяць")}</span><strong>{formatFlightTime(periods.month.seconds)}</strong><small>{periods.month.count} {t("польотів")}</small></div></div><FlightTimeline flights={drone.flights}/></>}
    {!open&&error && <p className="warning" role="alert">{error}</p>}{message && <p className="save-message" role="status">{message}</p>}
    {open && <EditorForm onRequestClose={close} className="surface flight-editor full-screen-form" onSubmit={save} aria-label={editing ? t("Редагувати політ") : t("Новий політ")}><h2>{editing ? t("Редагувати політ") : t("Новий політ")}</h2>{error&&<p className="warning" role="alert">{error}</p>}{!editing&&ordered[0]&&<button type="button" className="repeat-flight" onClick={()=>{setMinutes(String(Math.floor(ordered[0].durationSeconds/60)));setSeconds(String(ordered[0].durationSeconds%60));}}>{t("Повторити тривалість останнього:")} {formatFlightTime(ordered[0].durationSeconds)}</button>}<div className="flight-fields"><label>{t("Дата польоту")}<input type="date" required value={day} onChange={e => setDay(e.target.value)}/></label><label>{t("Хвилини")}<input autoFocus={compact} type="number" min="0" max="1440" step="1" required placeholder="5" value={minutes} onChange={e => setMinutes(e.target.value)}/></label><label>{t("Секунди")}<input type="number" min="0" max="59" step="1" required value={seconds} onChange={e => setSeconds(e.target.value)}/></label></div><label>{t("Примітка до польоту")}<textarea maxLength={8000} rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder={t("Місце, умови, результати перевірки…")}/></label><div className="actions"><button type="submit" className="primary">{t("Зберегти політ")}</button><button type="button" onClick={() => {if (!(minutes || notes || seconds !== '0') || confirm(t("Скасувати незбережені зміни польоту?"))) {setOpen(false); setError(''); onClose?.();}}}>{t("Скасувати")}</button></div></EditorForm>}
    {!compact&&(ordered.length ? <div className="surface flight-history"><div className="flight-table-wrap"><table className="flight-table"><thead><tr><th>{t("Дата")}</th><th>{t("Тривалість · год:хв:с")}</th><th>{t("Примітка")}</th><th>{t("Дії")}</th></tr></thead><tbody>{ordered.map(f => <tr key={f.id}><td><time dateTime={f.date}>{displayDay(f.date)}</time></td><td className="flight-time">{formatFlightTime(f.durationSeconds)}</td><td className="flight-note">{f.notes || '—'}</td><td><div className="flight-actions"><button disabled={open} onClick={() => showForm(f)} aria-label={t("Редагувати політ за {0}",[displayDay(f.date)])}><Icon name="edit"/>{t("Редагувати")}</button><button disabled={open} className="danger-action" onClick={() => remove(f)} aria-label={t("Видалити політ за {0}",[displayDay(f.date)])}><Icon name="trash"/>{t("Видалити")}</button></div></td></tr>)}</tbody></table></div></div> : <div className="surface empty"><Icon name="clock" className="empty-icon"/><h2>{t("Польотів ще немає")}</h2><p>{t("Додайте перший політ, щоб почати облік нальоту цієї моделі.")}</p></div>)}
    <p className="caption">{t("Наліт рахується із записаних польотів, а не з часу відкритої сторінки. Журнал входить у резервну копію кабінету.")}</p>
  </section>;
}
