import {filterFlights,groupFlights} from './flight-history';
import {EditorForm} from './EditorForm';
import {t,locale} from './i18n.ts';
import {useAndroidBackGuard} from './android';
import { useState, type FormEvent } from 'react';
import { Icon } from './Icon';
import { flightPeriodStats } from './insights';
import { FlightTimeline } from './FlightTimeline';
import { flightStats, formatFlightTime, removeDroneFlight, saveDroneFlight, type Drone, type DroneFlight } from './inventory-store';

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
const displayDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(locale);
type Props = { active?:boolean; drone: Drone; drones: Drone[]; onChange: (drones: Drone[]) => Promise<boolean>; compact?: boolean; onClose?:(saved?:boolean)=>void };
export function DroneFlights({ drone, drones, onChange, compact=false, onClose, active=true }: Props) {
  const [open, setOpen] = useState(compact);
  const [editing, setEditing] = useState<string | undefined>();
  const [day, setDay] = useState(today);
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('0');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  function close(){if(!(minutes||notes||seconds!=='0')||confirm(t("Скасувати незбережені зміни польоту?"))){setOpen(false);setError('');onClose?.();return true;}return false;}
  useAndroidBackGuard(active,()=>open?close():undefined);
  const stats = flightStats(drone.flights);
  const periods = flightPeriodStats(drone.flights,today());
  const ordered = [...drone.flights].reverse().sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
  const [range,setRange]=useState('all'),[from,setFrom]=useState(today),[to,setTo]=useState(today);let visible:DroneFlight[]=[],filterError='';try{visible=filterFlights(drone.flights,range,today(),from,to);}catch{filterError=t('Перевірте початок і кінець періоду.');}
  function showForm(flight?: DroneFlight) {
    setEditing(flight?.id); setDay(flight?.date ?? today());
    setMinutes(flight ? String(Math.floor(flight.durationSeconds / 60)) : '');
    setSeconds(flight ? String(flight.durationSeconds % 60) : '0'); setNotes(flight?.notes ?? '');
    setError(''); setMessage(''); setOpen(true);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const m = Number(minutes), s = Number(seconds);
      if (!minutes || !seconds || !Number.isInteger(m) || m < 0 || !Number.isInteger(s) || s < 0 || s > 59) throw new Error(t("Вкажіть цілі хвилини та секунди від 0 до 59."));
      if (await onChange(saveDroneFlight(drones, drone.id, { date: day, durationSeconds: m * 60 + s, notes }, editing))) {
        setOpen(false); onClose?.(true); setMessage(editing ? t("Політ оновлено. Наліт перераховано.") : t("Політ додано. Наліт оновлено."));
      }else setError(t('Не вдалося зберегти політ.'));
    } catch (e) { setError(e instanceof Error ? e.message : t("Не вдалося зберегти політ.")); }
  }
  async function remove(flight: DroneFlight) {
    if (!confirm(t("Видалити політ за {0} тривалістю {1}? Його час буде віднято від сумарного нальоту.",[displayDay(flight.date),formatFlightTime(flight.durationSeconds)]))) return;
    try {
      if (await onChange(removeDroneFlight(drones, drone.id, flight.id))) { setError(''); setMessage(t("Політ видалено. Наліт перераховано.")); }
    } catch (e) { setError(e instanceof Error ? e.message : t("Не вдалося видалити політ.")); }
  }
  return <section aria-label={t("Наліт дрона")} className="drone-flights">
    <div className="heading"><div><h2><Icon name="clock"/>{compact ? t("Додати політ · {0}",[drone.name]) : t("Наліт і журнал польотів")}</h2><p className="caption">{t("Додавайте фактичну тривалість польотів вручну. Час підсумовується для цієї моделі.")}</p></div>{!compact&&<button className="primary" disabled={open} onClick={() => showForm()}><Icon name="plus"/>{t("Додати політ")}</button>}</div>
    {!compact&&<><div className="flight-stats"><div><span>{t("Сумарний наліт · год:хв:с")}</span><strong>{formatFlightTime(stats.totalSeconds)}</strong></div><div><span>{t("Польотів")}</span><strong>{stats.count}</strong></div><div><span>{t("Останній політ")}</span><strong>{stats.lastDate ? displayDay(stats.lastDate) : '—'}</strong></div></div>
    <div className="period-stats"><div><span>{t("Цей тиждень · з понеділка")}</span><strong>{formatFlightTime(periods.week.seconds)}</strong><small>{periods.week.count} {t("польотів")}</small></div><div><span>{t("Цей місяць")}</span><strong>{formatFlightTime(periods.month.seconds)}</strong><small>{periods.month.count} {t("польотів")}</small></div></div><FlightTimeline flights={drone.flights}/></>}
    {!open&&error && <p className="warning" role="alert">{error}</p>}{message && <p className="save-message" role="status">{message}</p>}
    {open && <EditorForm onRequestClose={close} className="surface flight-editor full-screen-form" onSubmit={save} aria-label={editing ? t("Редагувати політ") : t("Новий політ")}><h2>{editing ? t("Редагувати політ") : t("Новий політ")}</h2>{error&&<p className="warning" role="alert">{error}</p>}{!editing&&ordered[0]&&<button type="button" className="repeat-flight" onClick={()=>{setMinutes(String(Math.floor(ordered[0].durationSeconds/60)));setSeconds(String(ordered[0].durationSeconds%60));}}>{t("Повторити тривалість останнього:")} {formatFlightTime(ordered[0].durationSeconds)}</button>}<div className="flight-fields"><label>{t("Дата польоту")}<input type="date" required value={day} onChange={e => setDay(e.target.value)}/></label><label>{t("Хвилини")}<input autoFocus={compact} type="number" min="0" max="1440" step="1" required placeholder="5" value={minutes} onChange={e => setMinutes(e.target.value)}/></label><label>{t("Секунди")}<input type="number" min="0" max="59" step="1" required value={seconds} onChange={e => setSeconds(e.target.value)}/></label></div><label>{t("Примітка до польоту")}<textarea aria-label={t("Примітка до польоту")} maxLength={8000} rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder={t("Місце, умови, результати перевірки…")}/></label><div className="actions"><button type="submit" className="primary">{t("Зберегти політ")}</button><button type="button" onClick={() => {if (!(minutes || notes || seconds !== '0') || confirm(t("Скасувати незбережені зміни польоту?"))) {setOpen(false); setError(''); onClose?.();}}}>{t("Скасувати")}</button></div></EditorForm>}
    {!compact&&<><div className="inventory-toolbar"><label>{t('Період журналу')}<select aria-label={t('Період журналу')} value={range} onChange={e=>setRange(e.target.value)}><option value="all">{t('Усі польоти')}</option><option value="7">{t('7 днів')}</option><option value="30">{t('30 днів')}</option><option value="custom">{t('Власний період')}</option></select></label>{range==='custom'&&<><label>{t('Від дати')}<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>{t('До дати')}<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></>}</div>{filterError&&<p role="alert" className="warning">{filterError}</p>}{groupFlights(visible).map(([date,records])=><section className="surface flight-history" key={date}><h3>{displayDay(date)} · {records.length} {t('польотів')} · {formatFlightTime(records.reduce((n,f)=>n+f.durationSeconds,0))}</h3><ul className="flight-records">{records.map(f=><li key={f.id}><strong>{formatFlightTime(f.durationSeconds)}</strong>{f.notes&&<p className="preserve-lines">{f.notes}</p>}<div className="actions"><button disabled={open} onClick={()=>showForm(f)} aria-label={t('Редагувати політ за {0}',[displayDay(f.date)])}>{t('Редагувати')}</button><button disabled={open} className="danger-action" onClick={()=>void remove(f)} aria-label={t('Видалити політ за {0}',[displayDay(f.date)])}>{t('Видалити')}</button></div></li>)}</ul></section>)}{!visible.length&&<div className="surface empty"><h2>{drone.flights.length?t('За цей період польотів немає'):t('Польотів ще немає')}</h2><button onClick={()=>drone.flights.length?setRange('all'):showForm()}>{drone.flights.length?t('Скинути фільтр'):t('Додати політ')}</button></div>}</>}

    <p className="caption">{t("Наліт рахується із записаних польотів, а не з часу відкритої сторінки. Журнал входить у резервну копію кабінету.")}</p>
  </section>;
}
