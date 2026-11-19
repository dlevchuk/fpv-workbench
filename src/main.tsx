import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { parseCli, compareCli } from './cli';
import './style.css';
import { Workbench } from './Workbench';

type Snapshot = { id: string; name: string; notes: string; cli: string; date: string };
type Drone = { id: string; name: string; frame: string; fc: string; notes: string; snapshots: Snapshot[] };
const key = 'betaflight-vault:v1';
function load(): Drone[] {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || !value.every(d => typeof d.id === 'string' && typeof d.name === 'string' && typeof d.frame === 'string' && typeof d.fc === 'string' && typeof d.notes === 'string' && Array.isArray(d.snapshots) && d.snapshots.every((s: Snapshot) => typeof s.id === 'string' && typeof s.name === 'string' && typeof s.notes === 'string' && typeof s.cli === 'string' && typeof s.date === 'string'))) throw new Error('Збережені дані мають невідомий формат.');
  return value;
}
export function ConfigVault() {
  const [error,setError] = useState('');
  const [drones,setDrones] = useState<Drone[]>(() => { try {return load();} catch {return [];} });
  const [selected,setSelected] = useState(drones[0]?.id ?? '');
  const [base,setBase] = useState(''), [next,setNext] = useState(''), [search,setSearch] = useState('');
  const [form,setForm] = useState<'drone'|'snapshot'|null>(null);
  const [draft,setDraft] = useState('');
  const drone = drones.find(d=>d.id===selected);
  const snapshots=drone?.snapshots ?? [];
  const a=snapshots.find(s=>s.id===base) ?? snapshots[0];
  const b=snapshots.find(s=>s.id===next) ?? snapshots[snapshots.length-1];
  const comparison=a&&b?compareCli(parseCli(a.cli),parseCli(b.cli),search):null;
  function save(value: Drone[]) {
    try { load(); localStorage.setItem(key,JSON.stringify(value)); setDrones(value);setError('');return true; }
    catch {setError('Не вдалося зберегти дані. Сховище недоступне, переповнене або містить пошкоджені дані. Оригінали не перезаписано.');return false;}
  }
  function create(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();const fields=new FormData(event.currentTarget);const name=String(fields.get('name')??'').trim();
    if(!name||name.length>120){setError('Назва: від 1 до 120 символів.');return;}
    if(form==='drone') {const id=crypto.randomUUID();if(save([...drones,{id,name,frame:String(fields.get('frame')??''),fc:String(fields.get('fc')??''),notes:String(fields.get('notes')??''),snapshots:[]}])){setSelected(id);setForm(null);}}
    else if(drone){try {const parsed=parseCli(draft);if(!parsed.entries.size&&!parsed.unsupported.length)throw new Error('Вставте конфігурацію CLI.');const snapshot={id:crypto.randomUUID(),name,notes:String(fields.get('notes')??''),cli:draft,date:new Date().toISOString()};if(save(drones.map(d=>d.id===drone.id?{...d,snapshots:[...d.snapshots,snapshot]}:d))){setNext(snapshot.id);setForm(null);setDraft('');}}catch(e){setError(e instanceof Error?e.message:'Помилка імпорту');}}
  }
  function rename(snapshot?: Snapshot){const name=prompt('Нова назва',snapshot?.name??drone?.name)?.trim();if(!name||name.length>120||!drone)return;save(drones.map(d=>d.id!==drone.id?d:snapshot?{...d,snapshots:d.snapshots.map(s=>s.id===snapshot.id?{...s,name}:s)}:{...d,name}));}
  function remove(snapshot?:Snapshot){if(!drone||!confirm(snapshot?`Видалити snapshot «${snapshot.name}»?`:`Видалити «${drone.name}» і ${snapshots.length} snapshot?`))return;save(snapshot?drones.map(d=>d.id===drone.id?{...d,snapshots:d.snapshots.filter(s=>s.id!==snapshot.id)}:d):drones.filter(d=>d.id!==drone.id));}
  function download(s:Snapshot){const url=URL.createObjectURL(new Blob([s.cli],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=`${s.id}.txt`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  return <><div className="shell"><aside><p className="eyebrow">⌄ &nbsp; DRONE MODELS</p>{drones.map(d=><button key={d.id} className={'model '+(d.id===selected?'active':'')} onClick={()=>{setSelected(d.id);setBase('');setNext('');setForm(null);}}><strong>{d.name}</strong><small>{d.fc||d.frame||'Нова модель'}</small></button>)}<button onClick={()=>setForm('drone')}>+ Додати модель</button><p className="privacy">Дані лише в цьому браузері. Експортуйте важливі конфігурації.</p></aside><main>{error&&<p role="alert" className="warning">{error}</p>}{form?<form onSubmit={create}><h1>{form==='drone'?'Нова модель':'Новий snapshot'}</h1><label>Назва<input name="name" required maxLength={120}/></label>{form==='drone'?<><label>Рама<input name="frame" maxLength={120}/></label><label>Flight controller<input name="fc" maxLength={120}/></label></>:<><label>Імпорт .txt<input type="file" accept=".txt,.cli,.dump,text/plain" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>524288)throw new Error('Ліміт файлу — 512 KiB');const bytes=await file.arrayBuffer();setDraft(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes));}catch(e){setError(e instanceof Error?e.message:'Не вдалося прочитати файл');}}}/></label><label>diff all або dump<textarea required rows={12} value={draft} onChange={e=>setDraft(e.target.value)} spellCheck={false}/></label></>}<label>Примітки<textarea name="notes" maxLength={8000} rows={2}/></label><div className="actions"><button className="primary" type="submit">Зберегти</button><button type="button" onClick={()=>setForm(null)}>Скасувати</button></div></form>:drone?<><div className="heading"><div><h1>{drone.name}</h1><p>{drone.fc} {drone.frame&&'· '+drone.frame}</p></div><div className="actions"><button onClick={()=>rename()}>Перейменувати</button><button onClick={()=>remove()}>Видалити модель</button><button className="primary" onClick={()=>setForm('snapshot')}>+ Snapshot</button></div></div>{drone.notes&&<p>{drone.notes}</p>}<section className="history" aria-label="Історія snapshot">{snapshots.map(s=><button key={s.id} className={s.id===b?.id?'active':''} onClick={()=>setNext(s.id)}><strong>{s.name}</strong><small>{new Date(s.date).toLocaleString('uk-UA')} · {parseCli(s.cli).version??'Версія невідома'}</small></button>)}</section>{comparison?<><div className="selectors"><label>Базовий snapshot<select value={a.id} onChange={e=>setBase(e.target.value)}>{snapshots.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Порівняти з<select value={b.id} onChange={e=>setNext(e.target.value)}>{snapshots.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div><div className="heading"><h2>Порівняння конфігурацій</h2><input aria-label="Пошук параметрів" placeholder="Пошук параметра…" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="comparison"><div className="pair title"><strong>{a.name}</strong><strong>{b.name}</strong></div>{comparison.changes.map(row=><div className={'pair '+row.status} key={row.key}><code><span className="gutter">{row.before?.line??''}</span><span className="code-text">{row.before?.raw??'—'}</span></code><code><span className="gutter">{row.after?.line??''}</span><span className="code-text">{row.after?.raw??'—'}</span></code></div>)}{!comparison.changes.length&&<p>Параметрів не знайдено</p>}</div><p className="legend">− Червоне: попереднє значення · + Зелене: нове значення</p><details><summary>Попередження аналізу ({comparison.warnings.length})</summary>{comparison.warnings.map(w=><p key={w}>{w}</p>)}</details><div className="actions"><button onClick={()=>download(b)}>Експорт оригіналу</button><button onClick={()=>rename(b)}>Перейменувати snapshot</button><button onClick={()=>remove(b)}>Видалити snapshot</button></div>{b.notes&&<p>{b.notes}</p>}<details><summary>Оригінальний CLI · {b.name}</summary><pre>{b.cli}</pre></details></>:<section className="empty"><h2>Почніть історію конфігурацій</h2><p>Збережіть перший diff all або dump для цієї моделі.</p><button className="primary" onClick={()=>setForm('snapshot')}>Імпортувати CLI</button></section>}</>:<section className="empty"><span className="mark">◈</span><h1>Кожен дрон має свою історію</h1><p>Створіть модель, збережіть CLI та порівнюйте налаштування між snapshot.</p><button className="primary" onClick={()=>setForm('drone')}>Створити першу модель</button></section>}<footer>Локальний MVP · Snapshot зберігає незмінні CLI, дату й коментар. GitHub OAuth та хмарне сховище ще не підключені.</footer></main></div></>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><Workbench vault={<ConfigVault/>}/></React.StrictMode>);
