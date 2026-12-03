import {saveText,openNativeFile} from './files';
import {readUnvalidated} from './storage';
import {isAndroid} from './android';
import {useAndroidBackGuard} from './android';
import { useRef, useState, type FormEvent } from 'react';
import { componentFields, decodeCabinet, droneStatuses, encodeCabinet, newDrone, storageKey, updateDroneDetails, flightStats, formatFlightTime, type CabinetData, type Drone, type DroneStatus } from './inventory-store';
import { parseCli } from './cli';
import { DroneNotes } from './DroneNotes';
import { SnapshotSummary } from './SnapshotSummary';
import { DroneFlights } from './DroneFlights';
import { Icon } from './Icon';

const displayDate = (date: string | null) => date ? new Date(date).toLocaleString('uk-UA') : 'Не вказано';
type Props = {
  active?:boolean; initialTab?: 'inventory' | 'configs'; data: CabinetData; selectedId: string; blocked: boolean; demo?: boolean;
  onSelect: (id: string) => void; onSave: (data: CabinetData, restore?: boolean) => Promise<boolean>;
  onDronesChange: (drones: Drone[]) => Promise<boolean>; onOpenConfigs: (id: string, snapshotId?: string) => void;
};
export function Cabinet({ data, selectedId, blocked, onSelect, onSave, onDronesChange, onOpenConfigs, demo = false, active=true, initialTab='inventory' }: Props) {
  const [draft, setDraft] = useState<Drone | null>(null);
  const [quickDrone,setQuickDrone]=useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [tab, setTab] = useState<'inventory' | 'configs' | 'notes' | 'flights'>(initialTab);
  const [ownerName, setOwnerName] = useState(data.profile.name);
  const [profileOpen, setProfileOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useAndroidBackGuard(active,()=>{
    if(draft){if(confirm('Закрити незбережену картку дрона?')){setDraft(null);setError('');}return true;}
    if(profileOpen){if(ownerName===data.profile.name||confirm('Закрити незбережений профіль?'))setProfileOpen(false);return true;}
    return false;
  });
  const importInput = useRef<HTMLInputElement>(null);
  const drone = data.drones.find(d => d.id === selectedId);
  const filtered = data.drones.filter(d => (status === 'all' || status === d.status) &&
    [d.name, d.inventoryId, d.serial, d.notes, ...d.noteCommits.flatMap(n => [n.title, n.body, n.author]), d.frameDiameterInches ?? '', d.motorKv ?? '', ...Object.keys(componentFields).map(k => d[k as keyof typeof componentFields])].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const fleetFlightTime = data.drones.reduce((sum, d) => sum + flightStats(d.flights).totalSeconds, 0);
  const snapshots = data.drones.reduce((sum, d) => sum + d.snapshots.length, 0);
  async function saveDrone(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!draft) return;
    try {
      if (await onDronesChange(updateDroneDetails(data.drones, draft))) {
        const id = draft.id;
        setDraft(null); setError(''); onSelect(id); setMessage('Картку дрона збережено.');
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Не вдалося зберегти картку.'); }
  }

  async function deleteDrone(d: Drone) {
    if (confirm(`Видалити «${d.name}», його примітки, ${d.snapshots.length} конфігурацій і ${d.flights.length} польотів? Цю дію не можна скасувати.`) && await onDronesChange(data.drones.filter(item => item.id !== d.id))) onSelect('');
  }
  async function restoreText(text: string) {
    setError(''); setMessage('');
    try {
      if(new TextEncoder().encode(text).length>10*1024*1024)throw new Error('Резервна копія перевищує 10 MiB.');
      const restored = decodeCabinet(text.replace(/^\uFEFF/,''));
      const flightCount = restored.drones.reduce((n, d) => n + d.flights.length, 0);
      const configCount = restored.drones.reduce((n, d) => n + d.snapshots.length, 0);
      if (!confirm(`Відновити ${restored.drones.length} дронів, ${configCount} конфігурацій і ${flightCount} польотів? Поточний кабінет (${data.drones.length} дронів) буде повністю замінено. Спочатку експортуйте поточні дані, якщо вони потрібні.`)) return;
      if (await onSave(restored, true)) { setOwnerName(restored.profile.name); setProfileOpen(false); setDraft(null); onSelect(''); setMessage('Кабінет відновлено з резервної копії.'); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Не вдалося відновити копію.'); }
    finally { if (importInput.current) importInput.current.value = ''; }
  }
  async function restore(file:File|undefined){
    if(!file)return;
    try{if(file.size>10*1024*1024)throw new Error('Резервна копія перевищує 10 MiB.');await restoreText(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));}
    catch(error){setError(error instanceof Error?error.message:'Не вдалося прочитати файл.');}
  }
  async function chooseBackup(){
    if(!isAndroid){importInput.current?.click();return;}
    try{const text=await openNativeFile('cabinet');if(text!==null)await restoreText(text);}catch(error){setError(error instanceof Error?error.message:'Не вдалося прочитати файл.');}
  }
  async function exportCli(cli:string,name:string,share=false){try{await saveText(cli,name,'text/plain',share);}catch(error){setError(error instanceof Error?error.message:'Помилка експорту.');}}
  async function backup(share=false) {
    try { await saveText(encodeCabinet(data), `fpv-workbench-${demo ? 'demo-' : ''}${new Date().toISOString().slice(0, 10)}.json`,'application/json',share); }
    catch (e) { setError(e instanceof Error ? e.message : 'Помилка експорту.'); }
  }
  async function exportUnreadable() {
    try { await saveText(await readUnvalidated(storageKey) ?? '', 'fpv-workbench-unreadable-storage.json'); }
    catch { setError('Немає доступу до локального сховища.'); }
  }
  return <div className="workspace-page cabinet-page">
    <div className="page-heading"><div><span className="eyebrow">{demo ? 'DEMO WORKSPACE' : 'PERSONAL WORKSPACE · LOCAL'}</span><h1>{drone && !draft ? drone.name : demo ? 'Демо-кабінет' : 'Мій кабінет'}</h1><p>{drone && !draft ? 'Картка дрона · інвентаризація, наліт, конфігурації та примітки' : `${data.profile.name || 'Ваш особистий простір'} · реєстр дронів та їхніх налаштувань`}</p></div><span className={'status ' + (demo ? 'demo-status' : 'ready')}>{demo ? 'Демо-дані' : isAndroid?'SQLite · на пристрої':'Лише цей браузер'}</span></div>
    {error && <p className="warning" role="alert">{error}</p>}{message && <p className="save-message" role="status">{message}</p>}
    <input ref={importInput} hidden className="backup-input" type="file" accept=".json,application/json" aria-label="Відновити резервну копію кабінету" onChange={e => void restore(e.target.files?.[0])}/>
    {draft ? <form onSubmit={saveDrone} className="drone-editor" aria-label="Редагування картки дрона">
      <div className="heading"><h2>{data.drones.some(d => d.id === draft.id) ? 'Редагувати дрон' : 'Новий дрон'}</h2><span className="caption">* Обов’язкове поле</span></div>
      <div className="form-grid"><label>Назва *<input required maxLength={120} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })}/></label><label>Інвентарний номер<input maxLength={120} placeholder="FPV-001" value={draft.inventoryId} onChange={e => setDraft({ ...draft, inventoryId: e.target.value })}/></label><label>Статус<select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as DroneStatus })}>{Object.entries(droneStatuses).map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label><label>Серійний номер<input maxLength={120} value={draft.serial} onChange={e => setDraft({ ...draft, serial: e.target.value })}/></label></div>
      <h2 className="form-section">Компоненти</h2><div className="form-grid"><label>Діаметр рами (дюйми)<input type="number" min="0.1" step="any" placeholder="5" value={draft.frameDiameterInches ?? ''} onChange={e => setDraft({ ...draft, frameDiameterInches: e.target.value === '' ? null : e.target.valueAsNumber })}/></label><label>KV моторів<input type="number" min="1" step="1" placeholder="1750" value={draft.motorKv ?? ''} onChange={e => setDraft({ ...draft, motorKv: e.target.value === '' ? null : e.target.valueAsNumber })}/></label>{Object.entries(componentFields).map(([field, title]) => <label key={field}>{title}<input maxLength={120} value={draft[field as keyof typeof componentFields]} onChange={e => setDraft({ ...draft, [field]: e.target.value })}/></label>)}</div>

<div className="actions"><button className="primary" type="submit">Зберегти картку</button><button type="button" onClick={() => {setDraft(null); setError('');}}>Скасувати</button></div>
    </form> : drone ? <>
      <div className="actions"><button onClick={() => onSelect('')}>Усі дрони</button><button onClick={() => setDraft({ ...drone })}><Icon name="edit"/>Редагувати картку</button><button className="primary" onClick={() => onOpenConfigs(drone.id)}>Порівняти конфігурації</button><button className="danger-action" onClick={() => deleteDrone(drone)}><Icon name="trash"/>Видалити дрон</button></div>
      <div className="drone-summary"><span className={'drone-status ' + drone.status}>{droneStatuses[drone.status]}</span><span>Інвентарний № <strong>{drone.inventoryId || 'не вказано'}</strong></span><span>{drone.snapshots.length} конфігурацій</span><span className="flight-time"><Icon name="clock"/> Наліт: {formatFlightTime(flightStats(drone.flights).totalSeconds)}</span></div>
      <div className="detail-tabs" aria-label="Розділи картки дрона">{([{ id: 'inventory', title: 'Інвентаризація' }, { id: 'flights', title: `Наліт (${drone.flights.length})` }, { id: 'configs', title: `Конфігурації (${drone.snapshots.length})` }, { id: 'notes', title: `Примітки (${drone.noteCommits.length})` }] as const).map(t => <button key={t.id} aria-pressed={tab === t.id} onClick={() => {setTab(t.id); setMessage('');}}>{t.title}</button>)}</div>
      {tab === 'inventory' && <><section className="surface"><h2>Паспорт та комплектація</h2><dl className="drone-specs"><div><dt>Серійний номер</dt><dd>{drone.serial || '—'}</dd></div>{Object.entries(componentFields).map(([field, title]) => <div key={field}><dt>{title}</dt><dd>{drone[field as keyof typeof componentFields] || '—'}</dd></div>)}<div><dt>Діаметр рами</dt><dd>{drone.frameDiameterInches !== null ? `${drone.frameDiameterInches}″` : '—'}</dd></div><div><dt>KV моторів</dt><dd>{drone.motorKv !== null ? `${drone.motorKv} KV` : '—'}</dd></div><div><dt>Остання версія Betaflight у snapshot</dt><dd>{drone.snapshots.length ? parseCli(drone.snapshots[drone.snapshots.length - 1].cli).version || 'Невідома' : 'Немає конфігурацій'}</dd></div><div><dt>Додано до кабінету</dt><dd>{displayDate(drone.createdAt)}</dd></div><div><dt>Картку оновлено</dt><dd>{displayDate(drone.updatedAt)}</dd></div></dl></section></>}
      {tab === 'configs' && <section className="surface"><div className="heading"><h2>Історія конфігурацій</h2><button onClick={() => onOpenConfigs(drone.id)}>Імпортувати / порівняти CLI</button></div>{drone.snapshots.length ? <div className="snapshot-records">{[...drone.snapshots].reverse().map(s => <article className="snapshot-record" key={s.id}><div className="heading"><div><strong>{s.name}{s.verified&&<span className="verified-label">Перевірена</span>}</strong><small>{displayDate(s.date)} · Betaflight {parseCli(s.cli).version || 'невідома'}</small><SnapshotSummary snapshot={s} previous={drone.snapshots[drone.snapshots.findIndex(item=>item.id===s.id)-1]}/></div><div className="actions"><button onClick={() => onOpenConfigs(drone.id, s.id)}>Порівняти</button><button onClick={() => void exportCli(s.cli,`${s.id}.txt`)}><Icon name="download"/>Експорт CLI</button>{isAndroid&&<button onClick={()=>void exportCli(s.cli,`${s.id}.txt`,true)}>Поділитися CLI</button>}</div></div>{s.notes && <p className="preserve-lines">{s.notes}</p>}</article>)}</div> : <div className="empty"><h2>Конфігурацій ще немає</h2><p>Імпортуйте diff all або dump для цього дрона. Конфігурація залишиться в історії його картки.</p></div>}</section>}
      {tab === 'flights' && <DroneFlights active={active} drone={drone} drones={data.drones} onChange={onDronesChange}/>}
      {tab === 'notes' && <DroneNotes active={active} drone={drone} drones={data.drones} owner={data.profile.name} onChange={onDronesChange}/>}

    </> : <>
      <div className="cabinet-stats fleet-stats"><div><span>Дронів у реєстрі</span><strong>{data.drones.length}</strong></div><div><span>Готові до польоту</span><strong>{data.drones.filter(d => d.status === 'ready').length}</strong></div><div><span>Збережено конфігурацій</span><strong>{snapshots}</strong></div><div><span>Наліт флоту · год:хв:с</span><strong className="fleet-flight-time">{formatFlightTime(fleetFlightTime)}</strong></div></div>
      <div className="actions"><button className="primary" disabled={blocked} onClick={() => {setDraft(newDrone()); setMessage('');}}><Icon name="plus"/>Додати дрон</button><button onClick={() => {setOwnerName(data.profile.name); setProfileOpen(!profileOpen);}}><Icon name="user"/>Профіль власника</button><button disabled={blocked} onClick={()=>void backup()}><Icon name="download"/>Експорт кабінету</button>{isAndroid&&<button disabled={blocked} onClick={()=>void backup(true)}>Поділитися кабінетом</button>}<button onClick={()=>void chooseBackup()}><Icon name="upload"/>Відновити з копії</button>{blocked && <button onClick={exportUnreadable}>Завантажити непрочитані дані</button>}</div>
      {profileOpen && <form className="surface profile-form" onSubmit={async e => {e.preventDefault(); if (await onSave({ ...data, profile: { name: ownerName.trim() } })) {setProfileOpen(false); setMessage('Профіль збережено.');}}}><label>Ім’я власника / назва команди<input maxLength={120} value={ownerName} onChange={e => setOwnerName(e.target.value)}/></label><div className="actions"><button className="primary">Зберегти профіль</button><button type="button" onClick={() => setProfileOpen(false)}>Скасувати</button></div></form>}
      <div className="inventory-toolbar"><label>Пошук у реєстрі<input placeholder="Назва, номер, компонент або примітка…" value={query} onChange={e => setQuery(e.target.value)}/></label><label>Статус<select value={status} onChange={e => setStatus(e.target.value)}><option value="all">Усі статуси</option>{Object.entries(droneStatuses).map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label></div>
      {data.drones.find(d=>d.id===quickDrone)&&<div className="quick-flight-panel"><DroneFlights key={quickDrone} compact active={active} drone={data.drones.find(d=>d.id===quickDrone)!} drones={data.drones} onChange={onDronesChange} onClose={saved=>{setQuickDrone('');if(saved)setMessage('Політ додано. Наліт оновлено.');}}/></div>}
      {data.drones.length ? <section className="surface inventory-list"><div className="heading"><h2>Мої дрони</h2><span className="caption" aria-live="polite">Знайдено {filtered.length} із {data.drones.length}</span></div><div className="inventory-table-wrap"><table className="inventory-table"><thead><tr><th>Дрон / інвентарний №</th><th>Статус</th><th>Flight controller</th><th>Наліт · год:хв:с</th><th>Конфігурації</th><th>Дії</th></tr></thead><tbody>{filtered.map(d => <tr key={d.id}><td><button className="drone-link" onClick={() => onSelect(d.id)}>{d.name}</button><small>{d.inventoryId || 'Без інвентарного номера'}{d.frameDiameterInches !== null ? ` · ${d.frameDiameterInches}″` : ''}</small></td><td><span className={'drone-status ' + d.status}>{droneStatuses[d.status]}</span></td><td>{d.fc || '—'}</td><td className="flight-time">{formatFlightTime(flightStats(d.flights).totalSeconds)}<small>Польотів: {d.flights.length}</small></td><td><button onClick={() => onOpenConfigs(d.id)} aria-label={`Конфігурації дрона ${d.name}`}>{d.snapshots.length} snapshot</button></td><td><button disabled={blocked||Boolean(quickDrone)} onClick={()=>setQuickDrone(d.id)} aria-label={`Додати політ для ${d.name}`}><Icon name="plus"/>Додати політ</button></td></tr>)}</tbody></table></div>{!filtered.length && <p>Нічого не знайдено. Змініть запит або статус.</p>}</section> : <section className="surface empty"><Icon name="drone" className="empty-icon"/><h2>Ваш флот починається тут</h2><p>Додайте дрон, запишіть його компоненти та зберігайте конфігурації й примітки в одній картці.</p><button className="primary" disabled={blocked} onClick={() => setDraft(newDrone())}>Додати перший дрон</button></section>}
    </>}
    <footer>{demo ? 'Демо-простір: зміни зберігаються тільки в пам’яті до перезавантаження.' : isAndroid?'Кабінет зберігається у SQLite на цьому пристрої. Видалення застосунку або очищення його даних видалить кабінет.':'Локальний кабінет без реєстрації та синхронізації.'} Експорт кабінету зберігає всі моделі, компоненти, CLI, примітки та журнал польотів. Snapshot CLI, дата й коментар незмінні після створення.</footer>
  </div>;
}
