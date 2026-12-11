import {CompactNoteField} from './CompactNoteField';
import {captureComparison,captureKind,detectCliCaptureKind,fullBaseline,type CaptureKind} from './config-capture';
import {readBetaflight} from './betaflight-usb';
import {chooseAction,confirmAction,promptAction} from './AndroidDialogs';
import {EditorForm} from './EditorForm';
import {AndroidPreferencePicker} from './AndroidPreferencePicker';
import {t,locale} from './i18n.ts';
import {useAndroidBackGuard,useAndroidBackFallback} from './android';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { parseCli } from './cli';
import { Icon } from './Icon';
import { SnapshotSummary } from './SnapshotSummary';
import { DiffSummary, type ChangeFilter } from './DiffSummary';
import {saveText,openNativeFile} from './files';
import {isAndroid,isMobile} from './android';
import './android-config-compare.css';
import { droneStatuses, type Drone, type Snapshot } from './inventory-store';

type Props = { active?:boolean; startCreating?:boolean; drones: Drone[]; selectedId: string; snapshotId: string; onSelect: (id: string) => void; onChange: (drones: Drone[]) => Promise<boolean>; onOpenCabinet: (id: string) => void };
export function ConfigVault({ active=true, startCreating=false, drones, selectedId, snapshotId, onSelect, onChange, onOpenCabinet }: Props) {
  const [base, setBase] = useState(''), [next, setNext] = useState(snapshotId), [search, setSearch] = useState('');
  const [screen,setScreen]=useState<'list'|'detail'|'compare'>('list');
  const [showAll,setShowAll]=useState(false),[preview,setPreview]=useState(false);
  const [name,setName]=useState(''),[notes,setNotes]=useState('');
  useAndroidBackFallback(isMobile&&active,()=>{if(screen==='list')return false;setScreen('list');return true;});
  const [creating, setCreating] = useState(false);
  const [changeFilter, setChangeFilter] = useState<ChangeFilter>('all');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [usbKind,setUsbKind]=useState<CaptureKind>();
  const [manualKind,setManualKind]=useState<CaptureKind>();
  const typeChoices=[
    {value:'unknown',label:t('Не визначено')},
    {value:'dump',label:t('Повний дамп')},
    {value:'diff',label:'diff all'},
  ] as const;
  const [reading,setReading]=useState(false);
  const readingLock=useRef(false), saveLock=useRef(false), openedFromShortcut=useRef(false);
  async function close(){if(readingLock.current||saveLock.current)return false;if((isMobile&&!name&&!draft&&!notes)||await confirmAction({title:t("Відхилити зміни?"),message:t("Закрити незбережений snapshot?"),confirmLabel:t("Відхилити зміни"),destructive:true})){setCreating(false);return true;}return false;}
  useAndroidBackGuard(active,()=>creating?preview&&!usbKind?(setPreview(false),true):close():undefined,()=>creating?close():undefined);
  useEffect(() => { setNext(snapshotId); }, [snapshotId]);
  const drone = drones.find(d => d.id === selectedId) || drones[0];
  const snapshots = drone?.snapshots || [];
  const baseline=fullBaseline(snapshots);
  const hasUntypedSnapshot=!baseline&&snapshots.some(snapshot=>!captureKind(snapshot));
  const b = snapshots.find(s => s.id === next) || snapshots[snapshots.length - 1];
  const previous = snapshots[snapshots.findIndex(s => s.id === b?.id) - 1];
  const a = snapshots.find(s => s.id === base) || (b&&captureKind(b)==='diff'?fullBaseline(snapshots,b.date):undefined) || previous || snapshots[0];
  const allComparison = a && b ? captureComparison(a,b) : null;
  const comparison = a && b ? captureComparison(a,b,search) : null;
  const visibleChanges = comparison?.changes.filter(row => changeFilter === 'all' || row.status === changeFilter) ?? [];
  const changedCount=allComparison?.changes.filter(row=>row.status!=='unchanged').length??0;
  const androidRows=visibleChanges.filter(row=>showAll||row.status!=='unchanged');

  function openCompare(before='',after=''){
    setBase(before);setNext(after);setSearch('');setChangeFilter('all');setShowAll(false);setScreen('compare');
  }
  function changeCompareMode(){
    setShowAll(!showAll);setChangeFilter('all');
  }
  async function startUsbImport(){
    if(!drone||readingLock.current)return;
    readingLock.current=true;
    try{
      if(!await confirmAction({title:t('Зчитати через USB'),message:t('Зніміть пропелери. Контролер може перезапуститися після зчитування; налаштування не зміняться.'),confirmLabel:t('Зчитати')}))return;
      setReading(true);setError('');
      const kind:CaptureKind=fullBaseline(drone.snapshots)?'diff':'dump';
      const cli=await readBetaflight(kind);
      setUsbKind(kind);setDraft(cli);setName(kind==='dump'?t('Повний дамп'):'diff all');setNotes('');
      setPreview(true);setCreating(true);
    }catch(e){setError(e instanceof Error?e.message:t('Помилка імпорту'));}
    finally{readingLock.current=false;setReading(false);}
  }
  async function startAddingConfig(){
    const source=!isAndroid?'manual':await chooseAction({title:t('Додати конфіг'),currentValue:'',choices:[
      {value:'usb',label:t('Зчитати через USB')},
      {value:'manual',label:t('З файлу або тексту')},
    ]});
    if(isAndroid&&source==='usb')await startUsbImport();
    if(source==='manual'){
      setUsbKind(undefined);setManualKind(undefined);setName('');setNotes('');setDraft('');
      setPreview(false);setError('');setCreating(true);
    }
  }
  useEffect(()=>{
    if(!isMobile||!active||!startCreating||!drone||openedFromShortcut.current)return;
    openedFromShortcut.current=true;
    void startAddingConfig();
  },[active,startCreating,drone?.id]);
  useAndroidBackGuard(active,()=>readingLock.current?false:undefined,()=>readingLock.current?false:undefined);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!drone||saveLock.current) return;
    const fields = new FormData(e.currentTarget);
    const title = String(fields.get('name') || '').trim();
    if (!title || title.length > 120) { setError(t("Назва: від 1 до 120 символів.")); return; }
    saveLock.current=true;
    try {
      if(usbKind==='dump'&&fullBaseline(drone.snapshots))throw new Error(t('Повний дамп уже є. Зчитайте diff all.'));
      const parsed = parseCli(draft);
      if (!parsed.entries.size && !parsed.unsupported.length) if(!usbKind||!parsed.version)throw new Error(t("Вставте конфігурацію CLI."));
      const kind=usbKind??detectCliCaptureKind(draft)??(isMobile?manualKind:undefined);
      const snapshot: Snapshot = { id: crypto.randomUUID(), name:title, notes: String(fields.get('notes') || ''), cli: draft, date: new Date().toISOString(), ...(kind?{captureKind:kind}:{}) };
      if (await onChange(drones.map(d => d.id === drone.id ? { ...d, snapshots: [...d.snapshots, snapshot] } : d))) { setNext(snapshot.id); setCreating(false); setScreen('list'); setPreview(false); setDraft(''); setUsbKind(undefined); setError(''); }else setError(t('Не вдалося зберегти конфігурацію.'));
    } catch (e) { setError(e instanceof Error ? e.message : t("Помилка імпорту")); }
    finally{saveLock.current=false;}
  }
  async function importNativeCli(){try{const text=await openNativeFile('cli');if(text!==null){setDraft(text);setManualKind(undefined);setError('');}}catch(error){setError(error instanceof Error?error.message:t("Не вдалося імпортувати CLI."));}}
  async function exportCli(share=false){if(!b)return;try{await saveText(b.cli,`${b.id}.txt`,'text/plain',share);}catch(error){setError(error instanceof Error?error.message:t("Помилка експорту."));}}
  async function rename(s: Snapshot) {
    const name = (await promptAction({title:t("Нова назва snapshot"),message:"",inputLabel:t("Назва"),initialValue:s.name,maxLength:120,confirmLabel:t("Зберегти")}))?.trim();
    if (!name || name.length > 120 || !drone) return;
    await onChange(drones.map(d => d.id === drone.id ? { ...d, snapshots: d.snapshots.map(item => item.id === s.id ? { ...item, name } : item) } : d));
  }
  async function setSnapshotType(snapshot:Snapshot,value:CaptureKind|'unknown'){
    if(!drone||saveLock.current)return;
    saveLock.current=true;
    try {
      if(!await onChange(drones.map(item=>item.id===drone.id?{
        ...item,snapshots:item.snapshots.map(s=>s.id===snapshot.id?{...s,captureKind:value==='unknown'?undefined:value}:s),
      }:item)))setError(t('Не вдалося зберегти конфігурацію.'));
      else setError('');
    } catch { setError(t('Не вдалося зберегти конфігурацію.')); }
    finally { saveLock.current=false; }
  }
  async function toggleVerified(s: Snapshot) {
    if (!drone) return;
    await onChange(drones.map(d => d.id === drone.id ? {...d, snapshots:d.snapshots.map(item => item.id===s.id ? {...item, verified:!item.verified} : item)} : d));
  }
  async function remove(s: Snapshot) {
    if (!drone || !await confirmAction({title:t("Видалити snapshot"),message:t("Видалити snapshot «{0}»? Цю дію не можна скасувати.",[s.name]),confirmLabel:t("Видалити"),destructive:true})) return;
    await onChange(drones.map(d => d.id === drone.id ? { ...d, snapshots: d.snapshots.filter(item => item.id !== s.id) } : d));
  }
  if(isMobile&&drone)return <section className="workspace-page android-stage-page">
    <header className="android-screen-heading"><div><h1>{t(screen==='compare'?'Порівняння':'Конфігурації')}</h1><small>{drone.name}</small></div></header>
    {error&&!creating&&<p role="alert" className="warning">{error}</p>}
    {screen==='list'&&<>
      <div className="android-config-baseline" role="status"><strong>{t(baseline?'Повний дамп уже в історії':hasUntypedSnapshot?'Повний дамп не підтверджено':'Повного дампа ще немає')}</strong><small>{isAndroid&&(baseline?t('Наступне зчитування: тільки diff all'):t('Наступне зчитування: повний дамп'))}</small>
        {hasUntypedSnapshot&&<small>{t('Якщо повний дамп уже збережено, відкрийте його й виберіть тип конфігурації.')}</small>}
      </div>
      {snapshots.length>0&&<div className="android-row-group">
      {[...snapshots].sort((l,r)=>Date.parse(r.date)-Date.parse(l.date)).map(snapshot=><button disabled={reading} className="android-list-link" key={snapshot.id} onClick={()=>{const savedBase=fullBaseline(snapshots,snapshot.date);if(captureKind(snapshot)==='diff'&&savedBase)openCompare(savedBase.id,snapshot.id);else{setNext(snapshot.id);setScreen('detail');}}}>
        <span><strong>{snapshot.name}</strong>
          <span className="android-snapshot-labels">
            <small className="android-config-chip">{captureKind(snapshot)==='dump'?t('Повний дамп'):captureKind(snapshot)==='diff'?'diff all':t('Тип не визначено')}</small>
            {snapshot.verified&&<small className="android-config-verified">{t('Перевірено')}</small>}
          </span>
          <small>{new Date(snapshot.date).toLocaleString(locale)} · Betaflight {parseCli(snapshot.cli).version||'—'}</small>
          {snapshot.notes&&<small className="android-line-preview">{snapshot.notes}</small>}
        </span><Icon name="chevron"/>
      </button>)}</div>}
      {!snapshots.length&&<p>{t('Конфігурацій ще немає')}</p>}
      <div className="android-config-actions">
        <button className="primary" disabled={reading} aria-haspopup="dialog" onClick={()=>void startAddingConfig()}>{t(reading?'Зчитую конфігурацію…':'Додати конфіг')}</button>
        {snapshots.length>=2&&<button disabled={reading} onClick={()=>openCompare()}>{t('Порівняти')}</button>}
      </div>
    </>}
    {screen==='detail'&&b&&<>
      <h2>{b.name}</h2>
      {!detectCliCaptureKind(b.cli)&&<div className="surface android-config-type">
        <AndroidPreferencePicker title={t('Тип конфігурації')} value={captureKind(b)??'unknown'} choices={typeChoices} onChange={next=>void setSnapshotType(b,next)}/>
      </div>}
      <details><summary>{t('Додаткові дії')}</summary><div className="actions">
        <button onClick={()=>void exportCli()}>{t('Експорт оригіналу')}</button>
        {isAndroid&&<button onClick={()=>void exportCli(true)}>{t('Поділитися CLI')}</button>}
        <button onClick={()=>void rename(b)}>{t('Редагувати назву')}</button>
        <button onClick={async()=>{const value=await promptAction({title:t('Редагувати примітку'),message:'',inputLabel:t('Примітка'),initialValue:b.notes,multiline:true,maxLength:8000,confirmLabel:t('Зберегти')});if(value!==null&&value.length<=8000)await onChange(drones.map(d=>d.id===drone.id?{...d,snapshots:d.snapshots.map(s=>s.id===b.id?{...s,notes:value}:s)}:d));}}>{t('Редагувати примітку')}</button>
        <button onClick={()=>void toggleVerified(b)}>{t(b.verified?'Зняти позначку «Перевірена»':'Позначити як перевірену')}</button>
        <button className="danger-action" onClick={()=>void remove(b)}>{t('Видалити snapshot')}</button>
      </div></details>
      {previous&&<button onClick={()=>openCompare(previous.id,b.id)}>{t('Порівняти з попереднім')}</button>}
      {b.notes&&<p className="preserve-lines">{b.notes}</p>}
      <pre className="android-cli-original">{b.cli}</pre>
    </>}
    {screen==='compare'&&a&&b&&<section className="android-compare">
      <div className="android-compare-summary">
        <strong role="status">{t('Параметрів зі змінами: {0}',[changedCount])}</strong>
        <button type="button" onClick={changeCompareMode}>{t(showAll?'Показати лише зміни':'Показати весь конфіг')}</button>
      </div>
      {captureKind(b)==='diff'&&<div className="android-config-baseline"><span>{t('Базовий snapshot')}: {new Date(a.date).toLocaleString(locale)}</span><small>{t('Показано лише параметри, присутні в diff all.')}</small><details><summary>{t('Переглянути оригінал CLI')}</summary><pre className="android-cli-original">{b.cli}</pre></details></div>}
      <div className="android-filter-fields">
        <label>{t('Базовий snapshot')}<select value={a.id} onChange={event=>setBase(event.target.value)}>{snapshots.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>{t('Порівняти з')}<select value={b.id} onChange={event=>setNext(event.target.value)}>{snapshots.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <button onClick={()=>{setBase(b.id);setNext(a.id);}}>{t('Поміняти місцями')}</button>
        <label>{t('Пошук параметрів')}<input type="search" value={search} onChange={event=>setSearch(event.target.value)}/></label>
      </div>
      <details className="android-compare-details">
        <summary>{t('Фільтри змін')}</summary>
        <DiffSummary changes={allComparison?.changes??[]} filter={changeFilter} onFilter={filter=>{if(filter==='unchanged')setShowAll(true);setChangeFilter(filter);}}/>
      </details>
      {androidRows.length>0&&<div className="android-cli-diff">
        <div className="android-cli-diff-key"><span>{t('Було')}</span><span aria-hidden="true">→</span><span>{t('Стало')}</span></div>
        {androidRows.map(row=><article key={row.key} className={'android-cli-change '+row.status}>
          <strong>{row.key}</strong>
          <div><code>{row.before?.raw??'—'}</code><span aria-hidden="true">→</span><code>{row.after?.raw??'—'}</code></div>
        </article>)}
      </div>}
      {!androidRows.length&&<p>{t(showAll||search||changeFilter!=='all'?'Немає параметрів за обраними фільтрами.':'Змін не знайдено')}</p>}
      {showAll&&([a,b] as const).map((snapshot,index)=><details className="android-compare-details" key={index}>
        <summary>{t(index===0?'Було':'Стало')} · {t('Оригінальний CLI ·')} {snapshot.name}</summary>
        <pre className="android-cli-original">{snapshot.cli}</pre>
      </details>)}
      {comparison?.warnings.map(warning=><p className="warning" key={warning}>{warning}</p>)}
    </section>}
    {creating&&<EditorForm className="full-screen-form android-stage-form" aria-label={t('Новий конфіг')} onRequestClose={close} onSubmit={event=>{if(!preview){event.preventDefault();const parsed=parseCli(draft);if(!parsed.entries.size&&!parsed.unsupported.length){setError(t('Вставте конфігурацію CLI.'));return;}setError('');setPreview(true);}else void create(event);}}>
      <h1>{t(preview?'Перегляд конфігурації':'Новий конфіг')}</h1>
      {error&&<p role="alert" className="warning">{error}</p>}
      <label>{t('Назва')}<input name="name" required maxLength={120} value={name} onChange={event=>setName(event.target.value)}/></label>
      {!preview&&(isAndroid?<button type="button" onClick={()=>void importNativeCli()}>{t('Вибрати файл')}</button>:<label>{t('Імпорт .txt')}<input type="file" accept=".txt,.cli,.dump,text/plain" onChange={async e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;try{if(file.size>524288)throw new Error(t('Ліміт файлу — 512 KiB'));setDraft(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer()));setManualKind(undefined);setError('');}catch(error){setError(error instanceof Error?error.message:t('Не вдалося прочитати файл'));}}}/></label>)}
      {preview&&!usbKind&&!detectCliCaptureKind(draft)&&<div className="surface android-config-type">
        <AndroidPreferencePicker title={t('Тип конфігурації')} value={manualKind??'unknown'} choices={typeChoices} onChange={next=>setManualKind(next==='unknown'?undefined:next)}/>
      </div>}
      <label>{t('Вставити CLI')}<textarea required readOnly={preview||!!usbKind} rows={12} spellCheck={false} value={draft} onChange={event=>{setDraft(event.target.value);setManualKind(undefined);}}/></label>
      <CompactNoteField label={t('Примітка (необов’язково)')} name="notes" maxLength={8000} value={notes} onChange={event=>setNotes(event.target.value)}/>
      <div className="actions"><button className="primary" type="submit">{t(preview?'Зберегти':'Переглянути')}</button><button type="button" onClick={()=>preview&&!usbKind?setPreview(false):close()}>{t(preview&&!usbKind?'Назад':'Скасувати')}</button></div>
    </EditorForm>}
  </section>;
  return <div className="shell"><aside><p className="eyebrow drone-models-title"><Icon name="drone"/>DRONE MODELS</p>{drones.map(d => <button key={d.id} className={'model ' + (d.id === drone?.id ? 'active' : '')} onClick={() => { if (creating && !confirm(t("Закрити незбережений snapshot?"))) return; onSelect(d.id); setBase(''); setNext(''); setCreating(false); }}><strong>{d.name}</strong><small>{d.inventoryId || d.fc || t("Нова модель")} · {d.snapshots.length} CLI</small></button>)}<button onClick={() => onOpenCabinet('')}>{t("Усі дрони")}</button><p className="privacy">{t("Усі конфігурації прив’язані до картки дрона.")}</p></aside><main>{!creating&&error && <p role="alert" className="warning">{error}</p>}
    {creating && drone ? <EditorForm aria-label={t("Новий snapshot ·")} onRequestClose={close} className="full-screen-form" onSubmit={create}>{error&&<p role="alert" className="warning">{error}</p>}<h1>{t("Новий snapshot ·")} {drone.name}</h1><label>{t("Назва")}<input name="name" required maxLength={120}/></label>{isMobile?<button type="button" onClick={()=>void importNativeCli()}>{t("Імпортувати CLI з файлу")}</button>:<label>{t("Імпорт .txt")}<input type="file" accept=".txt,.cli,.dump,text/plain" onChange={async e => { const file = e.target.files?.[0]; if (!file) return; try { if (file.size > 524288) throw new Error(t("Ліміт файлу — 512 KiB")); setDraft(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer())); setError(''); } catch (e) { setError(e instanceof Error ? e.message : t("Не вдалося прочитати файл")); } }}/></label>}<label>{t("diff all або dump")}<textarea required rows={12} value={draft} onChange={e => setDraft(e.target.value)} spellCheck={false}/></label><label>{t("Коментар до snapshot")}<textarea name="notes" maxLength={8000} rows={3}/></label><div className="actions"><button className="primary" type="submit">{t("Зберегти snapshot")}</button><button type="button" onClick={() => { if (!draft || confirm(t("Закрити незбережений snapshot?"))) setCreating(false); }}>{t("Скасувати")}</button></div></EditorForm> : drone ? <>
      <div className="heading"><div><h1>{drone.name}</h1><p>{drone.inventoryId && drone.inventoryId + ' · '}{drone.fc} {drone.frameDiameterInches !== null && `· ${drone.frameDiameterInches}″`}</p></div><div className="actions"><button onClick={() => onOpenCabinet(drone.id)}><Icon name="inventory"/>{t("Картка дрона")}</button><button className="primary" onClick={() => setCreating(true)}><Icon name="plus"/>Snapshot</button></div></div><span className={'drone-status ' + drone.status}>{droneStatuses[drone.status]}</span>{drone.noteCommits.length > 0 && <p className="caption">{t("Остання примітка:")} {drone.noteCommits[drone.noteCommits.length - 1].title} {t("· історія в картці дрона")}</p>}
      <section className="history" aria-label={t("Історія snapshot")}>{snapshots.map((s,i) => <button key={s.id} className={s.id === b?.id ? 'active' : ''} onClick={() => setNext(s.id)}><strong>{s.name}{s.verified && <span className="verified-label">{t("Перевірена")}</span>}</strong><small>{new Date(s.date).toLocaleString(locale)} · {parseCli(s.cli).version || t("Версія невідома")}</small><SnapshotSummary snapshot={s} previous={snapshots[i-1]}/></button>)}</section>
      {comparison ? <><div className="actions"><button disabled={!previous} onClick={() => {setBase(previous.id);setSearch('');setChangeFilter('all');}}>{t("Порівняти з попереднім")}</button><button aria-pressed={Boolean(b.verified)} onClick={() => toggleVerified(b)}>{b.verified ? t("Зняти позначку «Перевірена»") : t("Позначити як перевірену")}</button></div><p className="caption">{t("Позначка перевірки — ваша оцінка конфігурації; вміст CLI, дата й коментар залишаються незмінними.")}</p><div className="selectors"><label>{t("Базовий snapshot")}<select value={a.id} onChange={e => setBase(e.target.value)}>{snapshots.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>{t("Порівняти з")}<select value={b.id} onChange={e => setNext(e.target.value)}>{snapshots.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div><DiffSummary changes={allComparison?.changes ?? []} filter={changeFilter} onFilter={setChangeFilter}/><div className="heading"><h2>{t("Порівняння конфігурацій")}</h2><input aria-label={t("Пошук параметрів")} placeholder={t("Пошук параметра…")} value={search} onChange={e => setSearch(e.target.value)}/></div><div className="comparison"><div className="pair title"><strong>{a.name}</strong><strong>{b.name}</strong></div>{visibleChanges.map(row => <div className={'pair ' + row.status} key={row.key}><code><span className="gutter">{row.before?.line || ''}</span><span className="code-text">{row.before?.raw || '—'}</span></code><code><span className="gutter">{row.after?.line || ''}</span><span className="code-text">{row.after?.raw || '—'}</span></code></div>)}{!visibleChanges.length && <p className="diff-empty">{t("Немає параметрів за обраними фільтрами.")}</p>}</div><p className="caption" aria-live="polite">{t("Показано")} {visibleChanges.length} {t("із")} {allComparison?.changes.length ?? 0} {t("параметрів. Пошук застосовується до рядків.")}</p><p className="legend">{t("− Червоне: попереднє значення · + Зелене: нове значення")}</p><details><summary>{t("Попередження аналізу (")}{comparison.warnings.length})</summary>{comparison.warnings.map(w => <p key={w}>{w}</p>)}</details><div className="actions"><button onClick={()=>void exportCli()}><Icon name="download"/>{t("Експорт оригіналу")}</button>{isMobile&&<button onClick={()=>void exportCli(true)}>{t("Поділитися CLI")}</button>}<button onClick={() => rename(b)}><Icon name="edit"/>{t("Перейменувати snapshot")}</button><button onClick={() => remove(b)}><Icon name="trash"/>{t("Видалити snapshot")}</button></div>{b.notes && <section className="snapshot-note"><h2>{t("Коментар до snapshot")}</h2><p className="preserve-lines">{b.notes}</p></section>}<details><summary>{t("Оригінальний CLI ·")} {b.name}</summary><pre>{b.cli}</pre></details></> : <section className="empty"><h2>{t("Почніть історію конфігурацій")}</h2><p>{t("Збережіть перший diff all або dump для цієї моделі.")}</p><button className="primary" onClick={() => setCreating(true)}>{t("Імпортувати CLI")}</button></section>}
    </> : <section className="empty"><Icon name="drone" className="empty-icon"/><h1>{t("Додайте дрон до кабінету")}</h1><p>{t("У кожного дрона буде власна комплектація, примітки та історія CLI.")}</p><button className="primary" onClick={() => onOpenCabinet('')}>{t("Відкрити мій кабінет")}</button></section>}
    <footer>{t("Локальний кабінет · Snapshot зберігає незмінні CLI, дату й коментар. Повну резервну копію можна завантажити в кабінеті.")}</footer>
  </main></div>;
}
