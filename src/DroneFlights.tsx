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
const displayDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('uk-UA');
type Props = { active?:boolean; drone: Drone; drones: Drone[]; onChange: (drones: Drone[]) => Promise<boolean>; compact?: boolean; onClose?:(saved?:boolean)=>void };
export function DroneFlights({ drone, drones, onChange, compact=false, onClose, active=true }: Props) {
  const [open, setOpen] = useState(compact);
  const [editing, setEditing] = useState<string | undefined>();
  const [day, setDay] = useState(today);
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('0');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  useAndroidBackGuard(active,()=>{if(!open)return false;if(!(minutes||notes||seconds!=='0')||confirm('Скасувати незбережені зміни польоту?')){setOpen(false);setError('');onClose?.();}return true;});
  const stats = flightStats(drone.flights);
  const periods = flightPeriodStats(drone.flights,today());
  const ordered = [...drone.flights].reverse().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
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
      if (!minutes || !seconds || !Number.isInteger(m) || m < 0 || !Number.isInteger(s) || s < 0 || s > 59) throw new Error('Вкажіть цілі хвилини та секунди від 0 до 59.');
      if (await onChange(saveDroneFlight(drones, drone.id, { date: day, durationSeconds: m * 60 + s, notes }, editing))) {
        setOpen(false); onClose?.(true); setMessage(editing ? 'Політ оновлено. Наліт перераховано.' : 'Політ додано. Наліт оновлено.');
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Не вдалося зберегти політ.'); }
  }
  async function remove(flight: DroneFlight) {
    if (!confirm(`Видалити політ за ${displayDay(flight.date)} тривалістю ${formatFlightTime(flight.durationSeconds)}? Його час буде віднято від сумарного нальоту.`)) return;
    try {
      if (await onChange(removeDroneFlight(drones, drone.id, flight.id))) { setError(''); setMessage('Політ видалено. Наліт перераховано.'); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Не вдалося видалити політ.'); }
  }
  return <section aria-label="Наліт дрона" className="drone-flights">
    <div className="heading"><div><h2><Icon name="clock"/>{compact ? `Додати політ · ${drone.name}` : 'Наліт і журнал польотів'}</h2><p className="caption">Додавайте фактичну тривалість польотів вручну. Час підсумовується для цієї моделі.</p></div>{!compact&&<button className="primary" disabled={open} onClick={() => showForm()}><Icon name="plus"/>Додати політ</button>}</div>
    {!compact&&<><div className="flight-stats"><div><span>Сумарний наліт · год:хв:с</span><strong>{formatFlightTime(stats.totalSeconds)}</strong></div><div><span>Польотів</span><strong>{stats.count}</strong></div><div><span>Останній політ</span><strong>{stats.lastDate ? displayDay(stats.lastDate) : '—'}</strong></div></div>
    <div className="period-stats"><div><span>Цей тиждень · з понеділка</span><strong>{formatFlightTime(periods.week.seconds)}</strong><small>{periods.week.count} польотів</small></div><div><span>Цей місяць</span><strong>{formatFlightTime(periods.month.seconds)}</strong><small>{periods.month.count} польотів</small></div></div><FlightTimeline flights={drone.flights}/></>}
    {error && <p className="warning" role="alert">{error}</p>}{message && <p className="save-message" role="status">{message}</p>}
    {open && <form className="surface flight-editor" onSubmit={save} aria-label={editing ? 'Редагувати політ' : 'Новий політ'}><h2>{editing ? 'Редагувати політ' : 'Новий політ'}</h2>{!editing&&ordered[0]&&<button type="button" className="repeat-flight" onClick={()=>{setMinutes(String(Math.floor(ordered[0].durationSeconds/60)));setSeconds(String(ordered[0].durationSeconds%60));}}>Повторити тривалість останнього: {formatFlightTime(ordered[0].durationSeconds)}</button>}<div className="flight-fields"><label>Дата польоту<input type="date" required value={day} onChange={e => setDay(e.target.value)}/></label><label>Хвилини<input autoFocus={compact} type="number" min="0" max="1440" step="1" required placeholder="5" value={minutes} onChange={e => setMinutes(e.target.value)}/></label><label>Секунди<input type="number" min="0" max="59" step="1" required value={seconds} onChange={e => setSeconds(e.target.value)}/></label></div><label>Примітка до польоту<textarea maxLength={8000} rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Місце, умови, результати перевірки…"/></label><div className="actions"><button type="submit" className="primary">Зберегти політ</button><button type="button" onClick={() => {if (!(minutes || notes || seconds !== '0') || confirm('Скасувати незбережені зміни польоту?')) {setOpen(false); setError(''); onClose?.();}}}>Скасувати</button></div></form>}
    {!compact&&(ordered.length ? <div className="surface flight-history"><div className="flight-table-wrap"><table className="flight-table"><thead><tr><th>Дата</th><th>Тривалість · год:хв:с</th><th>Примітка</th><th>Дії</th></tr></thead><tbody>{ordered.map(f => <tr key={f.id}><td><time dateTime={f.date}>{displayDay(f.date)}</time></td><td className="flight-time">{formatFlightTime(f.durationSeconds)}</td><td className="flight-note">{f.notes || '—'}</td><td><div className="flight-actions"><button disabled={open} onClick={() => showForm(f)} aria-label={`Редагувати політ за ${displayDay(f.date)}`}><Icon name="edit"/>Редагувати</button><button disabled={open} className="danger-action" onClick={() => remove(f)} aria-label={`Видалити політ за ${displayDay(f.date)}`}><Icon name="trash"/>Видалити</button></div></td></tr>)}</tbody></table></div></div> : <div className="surface empty"><Icon name="clock" className="empty-icon"/><h2>Польотів ще немає</h2><p>Додайте перший політ, щоб почати облік нальоту цієї моделі.</p></div>)}
    <p className="caption">Наліт рахується із записаних польотів, а не з часу відкритої сторінки. Журнал входить у резервну копію кабінету.</p>
  </section>;
}
