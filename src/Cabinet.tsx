import {DroneCatalog} from './DroneCatalog';
import type {RegistrySort} from './registry-sort';
import {AndroidPreferencePicker} from './AndroidPreferencePicker';
import {applyDronePreset,type PresetKey} from './drone-preset-apply';
import {readCardDraft,saveCardDraft,clearCardDraft,type CardDraft} from './android-card-draft';
import type {DronePreset} from './drone-catalog';
import {EditorForm} from './EditorForm';
import {t,locale} from './i18n.ts';
import {saveText,openBinary,putPhoto,removePhoto} from './files';
import {documents,readUnvalidated} from './storage';
import {isAndroid,isMobile,useAndroidBackGuard,useAndroidBackFallback,requestLeave} from './android';
import {useLayoutEffect,useRef,useState,type FormEvent} from 'react';
import {componentFields,droneStatuses,newDrone,storageKey,updateDroneDetails,flightStats,formatFlightDuration,formatFlightTime,decodeCabinet,type CabinetData,type Drone,type DroneStatus} from './inventory-store';
import {parseCli} from './cli';
import {DroneNotes} from './DroneNotes';
import {SnapshotSummary} from './SnapshotSummary';
import {DroneFlights} from './DroneFlights';
import {BoardHistory} from './BoardHistory';
import {setDroneStatus} from './inventory-store';
import {SimulatorJournal} from './SimulatorJournal';
import {lastOpenedActiveDrone,type AndroidShortcut} from './shortcut-links';
import {Icon} from './Icon';
import {DronePhoto} from './DronePhoto';
import {Quad} from './Quad';
import {cabinetKey,type RestoreExtras} from './workspace-store';
import {BackupPanel} from './BackupPanel';
import {preparePhoto} from './photos';
import './android-cabinet-refresh.css';
import {confirmAction,promptAction} from './AndroidDialogs';
const displayDate=(date:string|null)=>date?new Date(date).toLocaleString(locale):t("Не вказано");
type Props={registrySort:RegistrySort;active?:boolean;initialTab?:'inventory'|'configs';initialShortcut?:AndroidShortcut;data:CabinetData;selectedId:string;onBack:()=>void;blocked:boolean;demo?:boolean;onSelect:(id:string)=>void;onSave:(data:CabinetData,restore?:boolean,extras?:RestoreExtras)=>Promise<boolean>;onDronesChange:(drones:Drone[])=>Promise<boolean>;onOpenConfigs:(id:string,snapshotId?:string,create?:boolean)=>void};
export function Cabinet({data,selectedId,onBack,blocked,onSelect,onSave,onDronesChange,onOpenConfigs,demo=false,active=true,initialTab='inventory',initialShortcut,registrySort}:Props){
 const [draft,setDraft]=useState<Drone|null>(null),[query,setQuery]=useState(''),[status,setStatus]=useState('all'),[archive,setArchive]=useState(false),[webSort,setSort]=useState('recent');
 const sort=isMobile?registrySort:webSort;
 const activeDrones=data.drones.filter(d=>d.status!=='archived');
 const flightShortcut=initialShortcut==='record-flight'&&!blocked;
 const startingFlightDrone=flightShortcut
  ? lastOpenedActiveDrone(activeDrones)??(activeDrones.length===1?activeDrones[0]:undefined)
  : undefined;
 const [tab,setTab]=useState<'inventory'|'configs'|'notes'|'flights'|'specs'|'history'>(initialTab),[quickDrone,setQuickDrone]=useState(startingFlightDrone?.id??''),[ownerName,setOwnerName]=useState(data.profile.name),[profileOpen,setProfileOpen]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[photoBusy,setPhotoBusy]=useState(false);
 const [menuOpen,setMenuOpen]=useState(false);
 const actionsToggle=useRef<HTMLButtonElement>(null),flightLink=useRef<HTMLButtonElement>(null),hardwareEdit=useRef<HTMLButtonElement>(null),subview=useRef<HTMLElement>(null);
 const subviewBack=useRef<{tab:typeof tab;trigger:'menu'|'flights'}|null>(null);
 const nextCardFocus=useRef<'menu'|'flights'|'subview'|'hardware'|null>(null);
 const [journalOpen,setJournalOpen]=useState(initialShortcut==='record-simulator');
 const [startSimulatorDraft,setStartSimulatorDraft]=useState(initialShortcut==='record-simulator');
 const [chooseFlightDrone,setChooseFlightDrone]=useState(flightShortcut&&!startingFlightDrone);
 const [quickFlightFromShortcut,setQuickFlightFromShortcut]=useState(Boolean(startingFlightDrone));
 function closeJournal(){setJournalOpen(false);setStartSimulatorDraft(false);}
 function changeArchive(next:boolean){
  setArchive(next);setStatus('all');setQuery('');setMenuOpen(false);
 }
 function resetFilters(){setQuery('');setStatus('all');}
 function changeTab(next:typeof tab){setMenuOpen(false);setMessage('');setTab(next);}
 function openSubview(next:'history'|'flights'){
  subviewBack.current={tab:tab==='history'||tab==='flights'?'inventory':tab,trigger:next==='history'?'menu':'flights'};
  nextCardFocus.current='subview';changeTab(next);
 }
 function closeSubview(){
  if(tab!=='history'&&tab!=='flights')return false;
  const previous=subviewBack.current;
  nextCardFocus.current=previous?.trigger??null;subviewBack.current=null;
  changeTab(previous?.tab??'inventory');
  return true;
 }
 useAndroidBackFallback(isMobile&&active,()=>{
  if(catalog)return false;
  if(journalOpen){closeJournal();return true;}
  if(chooseFlightDrone){setChooseFlightDrone(false);return true;}
  if(menuOpen){setMenuOpen(false);return true;}
  if(closeSubview())return true;
  if(tab!=='inventory'){changeTab('inventory');return true;}
  if(archive&&!selectedId){changeArchive(false);return true;}
  return false;
 });
 useLayoutEffect(()=>{
  if(!isMobile)return;
  setTab(initialTab);
  setMenuOpen(false);
  subviewBack.current=null;nextCardFocus.current=null;
 },[selectedId,initialTab]);
 const showingDroneCard=Boolean(selectedId&&!draft);
 useLayoutEffect(()=>{
  if(isMobile&&active)document.querySelector('.android-material .editor-content')?.scrollTo(0,0);
 },[active,tab,journalOpen,selectedId,showingDroneCard]);
 useLayoutEffect(()=>{
  if(!isMobile||!active||!showingDroneCard)return;
  const target=nextCardFocus.current;
  nextCardFocus.current=null;
  (target==='menu'?actionsToggle.current:target==='flights'?flightLink.current:target==='subview'?subview.current:target==='hardware'?hardwareEdit.current:null)?.focus({preventScroll:true});
 },[active,tab,showingDroneCard]);
 const [adding,setAdding]=useState(false),[catalog,setCatalog]=useState(false);
 const [preset,setPreset]=useState<DronePreset|null>(null);
 const touched=useRef(new Set<PresetKey>()), launchedFromCatalog=useRef(false),photoTouched=useRef(false);
 const [presetPreserved,setPresetPreserved]=useState(false);
 const [savedDraft,setSavedDraft]=useState(()=>isMobile&&!demo?readCardDraft():null);
 function resumeDraft(saved:CardDraft){
  startDroneDraft(saved.drone);photoTouched.current=true;setPreset(saved.preset);setPendingPhoto(saved.photo);touched.current=new Set(saved.touched);
 }
 async function deleteDraft(saved:CardDraft){
  if(!await confirmAction({title:t('Видалити чернетку'),message:t('Чернетку буде видалено з цього пристрою.'),confirmLabel:t('Видалити чернетку'),destructive:true}))return;
  try{clearCardDraft(saved.drone.id);setSavedDraft(null);setMessage('');setError('');}
  catch{setError(t('Не вдалося видалити чернетку.'));}
 }
 async function keepDraft(){
  if(!draft||photoLock.current)return;
  if(savedDraft&&savedDraft.drone.id!==draft.id&&!await confirmAction({title:t('Замінити чернетку?'),message:t('Раніше збережена чернетка буде замінена.'),confirmLabel:t('Замінити')}))return;
  const saved={drone:draft,preset,touched:new Set(touched.current),photo:pendingPhoto};
  try{
   saveCardDraft(saved);setSavedDraft(saved);setDraft(null);setPendingPhoto(null);setPreset(null);setPresetPreserved(false);setError('');
   setMessage(t('Чернетку збережено.'));
  }catch{setError(t('Не вдалося зберегти чернетку.'));}
 }
 function startDroneDraft(next:Drone){
  setMessage('');setPreset(null);setPresetPreserved(false);setPendingPhoto(null);setDraft(next);touched.current.clear();launchedFromCatalog.current=false;photoTouched.current=false;
 }
 function updatePresetField<K extends PresetKey>(key:K,value:Drone[K]){
  touched.current.add(key);setDraft(old=>old?{...old,[key]:value}:null);
 }
 function selectPreset(chosen:DronePreset,photo?:Uint8Array){
  if(!draft){touched.current.clear();launchedFromCatalog.current=true;photoTouched.current=false;}
  const result=applyDronePreset(draft??{...newDrone(),status:'ready'},chosen,preset,touched.current);
  if(!draft?.photo&&!photoTouched.current)setPendingPhoto(photo??null);
  setPreset(chosen);setPresetPreserved(result.preserved);setDraft(result.drone);setCatalog(false);
 }
 useAndroidBackGuard(isMobile&&active,()=>{
  if(draft)return undefined;

  if(adding){setAdding(false);return true;}
 });
 const photoInput=useRef<HTMLInputElement>(null);
 const photoLock=useRef(false);
 const [pendingPhoto,setPendingPhoto]=useState<Uint8Array|null>(null);
 async function closeDraft(returnToCatalog=true){
  if(photoLock.current)return false;
  if(!draft)return true;
  if(!await confirmAction({title:t('Картку не збережено'),message:t('Закрити незбережену картку дрона?'),confirmLabel:t('Закрити картку')}))return false;
  setDraft(null);setPendingPhoto(null);setCatalog(returnToCatalog&&launchedFromCatalog.current);setPreset(null);setPresetPreserved(false);launchedFromCatalog.current=false;setError('');
  return true;
 }
 async function closeProfile(){
  if(ownerName!==data.profile.name&&!await confirmAction({title:t('Профіль не збережено'),message:t('Закрити незбережений профіль?'),confirmLabel:t('Закрити профіль')}))return false;
  setProfileOpen(false);return true;
 }
 useAndroidBackGuard(active,()=>{if(draft&&!catalog)return closeDraft();if(profileOpen)return closeProfile();return undefined;},()=>{if(draft)return closeDraft(false);if(profileOpen)return closeProfile();return undefined;});
 const drone=data.drones.find(d=>d.id===selectedId);
 const searchQuery=(isMobile?query.trim():query).toLocaleLowerCase(isMobile?locale:undefined);
 const filtered=data.drones.filter(d=>(archive?d.status==='archived':d.status!=='archived')&&(status==='all'||d.status===status)&&[d.name,d.model,d.serial,...(isMobile?[d.frame,d.fc,d.esc,d.motors,d.receiver,d.vtx,d.camera,d.battery,d.motorKv]:[])].join(' ').toLocaleLowerCase(isMobile?locale:undefined).includes(searchQuery)).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='flight'?flightStats(b.flights).totalSeconds-flightStats(a.flights).totalSeconds:sort==='added'?(b.createdAt??'').localeCompare(a.createdAt??''):(b.lastOpenedAt??b.updatedAt??b.createdAt??'').localeCompare(a.lastOpenedAt??a.updatedAt??a.createdAt??''));
 async function withPhotoLock(operation:()=>Promise<void>,fallback:string){
  if(photoLock.current)return;
  photoLock.current=true;
  setPhotoBusy(true);
  setError('');
  try{await operation();}
  catch(error){setError(error instanceof Error?error.message:fallback);}
  finally{photoLock.current=false;setPhotoBusy(false);}
 }

 async function saveDrone(event:FormEvent){
  event.preventDefault();
  if(!draft)return;
  await withPhotoLock(async()=>{
   const id=pendingPhoto?crypto.randomUUID():null;
   const next=id?{...draft,photo:{id,mime:'image/jpeg'}}:draft;
   const drones=updateDroneDetails(data.drones,next);
   if(id&&pendingPhoto)await putPhoto(id,pendingPhoto,demo);
   let saved=false;
   try{saved=await onDronesChange(drones);}
   finally{if(!saved&&id)await removePhoto(id,demo).catch(()=>{});}
   if(!saved){setError(t('Не вдалося зберегти картку.'));return;}
   if(isMobile&&!demo&&savedDraft?.drone.id===draft.id){
    try{clearCardDraft(draft.id);}catch{/* A committed card is not rolled back for obsolete draft cleanup. */}
    setSavedDraft(null);
   }
   setDraft(null);
   setPreset(null);
   setCatalog(false);
   setPendingPhoto(null);
   onSelect(draft.id);
   setMessage(t("Картку дрона збережено."));
  },t("Не вдалося зберегти картку."));
 }

 function choosePhoto(){
  if(!isAndroid){photoInput.current?.click();return;}
  void withPhotoLock(async()=>{
   const bytes=await openBinary('photo');
   if(bytes){const prepared=await preparePhoto(bytes);photoTouched.current=true;setPendingPhoto(prepared);}
  },t("Фото недоступне."));
 }
 async function changeStatus(d:Drone){if(await onDronesChange(data.drones.map(item=>item.id===d.id?setDroneStatus(item,d.status==='archived'?'maintenance':'archived'):item)))setMessage(d.status==='archived'?t("Дрон відновлено з архіву."):t("Дрон додано в архів."));}
 async function remove(drone:Drone){
  if(await promptAction({title:t("Видалити дрон"),message:t("Щоб назавжди видалити дрон разом з усією історією, введіть його назву: {0}",[drone.name]),expectedValue:drone.name,inputLabel:t("Назва дрона"),confirmLabel:t("Видалити дрон"),destructive:true})!==drone.name)return;
  const remaining=data.drones.filter(item=>item.id!==drone.id);
  if(!await onDronesChange(remaining))return;
  onSelect('');
  const id=drone.photo?.id;
  if(!isMobile||!id||remaining.some(item=>item.photo?.id===id))return;
  // The internal rollback snapshot may still refer to this file.
  try{
   const rollback=await documents.read('backup:'+cabinetKey);
   if(!rollback||!decodeCabinet(rollback,true).drones.some(item=>item.photo?.id===id))await removePhoto(id);
  }catch{/* Keep the photo if rollback references cannot be checked. */}
 }
 async function exportCli(cli:string,name:string){try{await saveText(cli,name,'text/plain');}catch(e){setError(e instanceof Error?e.message:t("Помилка експорту."));}}
 const alerts=<>{error&&<p role="alert" className="warning">{error}</p>}{message&&<p role="status" className="save-message">{message}</p>}</>;
 const configs=drone&&(<section className="surface android-config-history"><div className="heading"><h2>{t("Історія конфігурацій")}</h2><div className="android-card-config-actions"><button type="button" disabled={blocked} aria-haspopup={isAndroid?'dialog':undefined} onClick={()=>onOpenConfigs(drone.id,undefined,true)}>{t('Додати конфіг')}</button><button type="button" disabled={blocked} onClick={()=>onOpenConfigs(drone.id)}>{t("Імпортувати / порівняти CLI")}</button></div></div>{[...drone.snapshots].reverse().map(s=><article key={s.id} className="snapshot-record"><strong>{s.name}</strong><small>{displayDate(s.date)} · Betaflight {parseCli(s.cli).version||t("Невідома")}</small><SnapshotSummary snapshot={s} previous={drone.snapshots[drone.snapshots.findIndex(item=>item.id===s.id)-1]}/><p>{s.notes}</p><div className="actions"><button onClick={()=>onOpenConfigs(drone.id,s.id)}>{t("Порівняти")}</button><button onClick={()=>void exportCli(s.cli,`${s.id}.txt`)}>{t("Експорт CLI")}</button></div></article>)}{!drone.snapshots.length&&<p>{t("Конфігурацій ще немає")}</p>}</section>);
 if(isMobile&&catalog)return <DroneCatalog onBack={()=>setCatalog(false)} onChoose={selectPreset}/>;
 if(draft){
  const photoActions=<><button type="button" disabled={photoBusy} onClick={()=>void choosePhoto()}>{t(isMobile&&(draft.photo||pendingPhoto)?'Змінити фото':'Обрати фото')}</button>{(draft.photo||pendingPhoto)&&<button type="button" disabled={photoBusy} onClick={()=>{photoTouched.current=true;setPendingPhoto(null);setDraft({...draft,photo:null});}}>{t("Прибрати фото")}</button>}</>;
  const photoEditor=<div className="photo-editor">
   <DronePhoto photo={draft.photo} preview={pendingPhoto}/>
   {isMobile?<div className="android-photo-controls">{photoActions}</div>:photoActions}
   <small>{t(isMobile?"Фото · JPEG / PNG до 2 MiB":"JPEG / PNG до 2 MiB · фото буде зменшено до 1024 px")}</small>
   <input ref={photoInput} hidden type="file" accept="image/jpeg,image/png" aria-label={t("Фото дрона")} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void withPhotoLock(async()=>{if(file.size>2*1024*1024)throw new Error(t("Фото перевищує 2 MiB."));const prepared=await preparePhoto(new Uint8Array(await file.arrayBuffer()));photoTouched.current=true;setPendingPhoto(prepared);},t("Фото недоступне."));}}/>
  </div>;
  const nameField=<label>{t(isMobile?"Назва дрона":"Назва *")}<input required maxLength={120} value={draft.name} onChange={e=>updatePresetField("name",e.target.value)}/></label>;
  const modelField=<label>{t(isMobile?"Модель":"Модель / пресет")}<input maxLength={120} value={draft.model} onChange={e=>updatePresetField("model",e.target.value)}/></label>;
  const statusField=<label>{t("Статус")}<select aria-label={t("Статус")} value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as DroneStatus})}>{Object.entries(droneStatuses).map(([id,label])=><option key={id} value={id}>{isMobile&&id==='ready'?t('Готовий'):label}</option>)}</select></label>;
  const hardware=<><label>{t("Рама")}<input maxLength={120} placeholder={t("65 мм або 5″")} value={draft.frame} onChange={e=>updatePresetField("frame",e.target.value)}/></label>{Object.entries(componentFields).map(([field,label])=><label key={field}>{isMobile&&field==='fc'?t('Польотний контролер'):label}<input maxLength={120} value={draft[field as keyof typeof componentFields]} onChange={e=>updatePresetField(field as keyof typeof componentFields,e.target.value)}/></label>)}<label>{t("KV моторів")}<input type="number" min="1" step="1" value={draft.motorKv??''} onChange={e=>updatePresetField('motorKv',e.target.value===''?null:e.target.valueAsNumber)}/></label></>;
  const serial=<label>{t("Серійний номер")}<input maxLength={120} value={draft.serial} onChange={e=>setDraft({...draft,serial:e.target.value})}/></label>;
  const editing=data.drones.some(item=>item.id===draft.id);
  const heading=editing?t("Редагувати дрон"):t(isMobile?"Власна збірка":"Новий дрон");
  if(isMobile)return <div className="workspace-page">
   <EditorForm onRequestClose={()=>closeDraft()} aria-busy={photoBusy} className="full-screen-form android-stage-form android-drone-editor" aria-label={heading} onSubmit={saveDrone}>
    <div className="android-drone-editor-content">
     <div className="android-drone-preset-row">
      <h1>{heading}</h1>
      {!editing&&!demo&&<button type="button" disabled={photoBusy} onClick={()=>void keepDraft()}>{t('Зберегти чернетку')}</button>}
     </div>
     {alerts}
     {photoEditor}
     <div className="android-filter-fields" inert={photoBusy}>
      {nameField}
      <AndroidPreferencePicker title={t('Статус')} value={draft.status} choices={(Object.keys(droneStatuses) as DroneStatus[]).map(value=>({value,label:value==='ready'?t('Готовий'):droneStatuses[value]}))} disabled={photoBusy} onChange={value=>setDraft(current=>current?{...current,status:value}:null)}/>
      {modelField}
      <div className="android-drone-preset-row">
       {preset&&<div><strong>{preset.model} · {preset.variant}</strong><small>{[draft.frame,draft.fc,draft.camera,draft.motorKv].filter(Boolean).join(' · ')}</small><small><a href={preset.source} target="_blank" rel="noreferrer">{t('Виробник')}</a> · {t('Перевірено {0}',[new Date(preset.checked+'T12:00:00').toLocaleDateString(locale)])}</small></div>}
       <button type="button" onClick={()=>setCatalog(true)}>{t(preset?'Змінити пресет':'Обрати пресет')}</button>
      </div>
      {presetPreserved&&<small role="status">{t('Ручні зміни збережено.')}</small>}
      <details><summary>{t('Комплектація')}</summary><div className="android-filter-fields">{hardware}</div></details>
      <details><summary>{t('Серійний номер')}</summary>{serial}</details>
     </div>
    </div>
    <footer className="android-drone-editor-actions">
      <button type="button" disabled={photoBusy} onClick={()=>void closeDraft()}>{t('Скасувати')}</button>
      <button className="primary" disabled={photoBusy} type="submit">{t(editing?'Зберегти':'Створити дрон')}</button>
    </footer>
   </EditorForm>
  </div>;
  return <div className="workspace-page">
   <EditorForm onRequestClose={()=>closeDraft()} aria-busy={photoBusy} className="full-screen-form drone-editor" aria-label={t('Редагування картки дрона')} onSubmit={saveDrone}>
    <header className="form-header"><button type="button" onClick={()=>void closeDraft()}>{t('Скасувати')}</button><h1>{heading}</h1>
     <button className="primary" disabled={photoBusy} type="submit">{t('Зберегти картку')}</button></header>
    {alerts}<p>{t('* Обов’язкове поле')}</p>{photoEditor}
    <div className="form-grid" inert={photoBusy}>{nameField}{modelField}{statusField}{hardware}{serial}</div>
   </EditorForm>
  </div>;
 }
 const recovery=<>{blocked&&<button onClick={async()=>{try{await saveText(await readUnvalidated(storageKey)??'','unreadable-cabinet.json');}catch{setError(t("Немає доступу до локального сховища."));}}}>{t("Завантажити непрочитані дані")}</button>}</>;
 if(isMobile){
  if(journalOpen&&!drone)return <SimulatorJournal active={active} blocked={blocked} initialCreate={startSimulatorDraft} sessions={data.profile.simulatorSessions??[]} legacyPriorSeconds={data.profile.priorSimulatorSeconds} priorTimes={data.profile.priorSimulatorTimes??[]} drones={data.drones}
   onChange={simulatorSessions=>onSave({...data,profile:{...data.profile,simulatorSessions}})}
   onPriorChange={(priorSimulatorTimes,priorSimulatorSeconds)=>onSave({...data,profile:{...data.profile,priorSimulatorTimes,priorSimulatorSeconds}})} onBack={closeJournal} onOpenDrone={id=>{closeJournal();onSelect(id);}}/>;
  const quick=data.drones.find(item=>item.id===quickDrone);
  const stats=(item:Drone)=>formatFlightDuration(flightStats(item.flights).totalSeconds);
  const statusText=(item:Drone)=>item.status==='ready'?t('Готовий'):droneStatuses[item.status];
  const newDraft=()=>setAdding(true);
  const quickEditor=quick&&<DroneFlights key={quick.id} compact active={active} drone={quick} drones={data.drones} onChange={onDronesChange} onChooseOther={quickFlightFromShortcut&&activeDrones.length>1?()=>setChooseFlightDrone(true):undefined} onClose={saved=>{setQuickDrone('');setQuickFlightFromShortcut(false);if(saved)setMessage(t('Політ додано. Наліт оновлено.'));}}/>;
  if(drone){
   const {totalSeconds,count}=flightStats(drone.flights);
   const flightPlural=new Intl.PluralRules(locale).select(count);
   const flightCount=t(flightPlural==='one'?'{0} політ':flightPlural==='few'?'{0} польоти':'{0} польотів',[count.toLocaleString(locale)]);
   const specs=([
    [t('Модель'),drone.model],[t('Рама'),drone.frame],
    ...Object.entries(componentFields).map(([field,label])=>[field==='fc'?t('Польотний контролер'):label,drone[field as keyof typeof componentFields]]),
    [t('KV моторів'),drone.motorKv],[t('Серійний номер'),drone.serial],
   ] as [string,string|number|null][]).filter(([,value])=>value!==''&&value!==null);
   const tabs=([
    ['inventory', t('Огляд')], ['configs', t('Конфігурації')], ['notes', t('Примітки')],
   ] as const);
   return <div className="workspace-page android-stage-page android-drone-detail">
    <header className="android-screen-heading android-drone-heading">
     <button type="button" className="android-icon-action" aria-label={t('Назад')} onClick={()=>{if(!closeSubview())onBack();}}><Icon name="back"/></button>
     <DronePhoto photo={drone.photo}/>
     <div><h1>{drone.name}</h1><small>{drone.model||t('Власна збірка')}</small></div>
     <button type="button" className="android-icon-action" aria-label={t('Додаткові дії')} ref={actionsToggle} aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}><Icon name="more"/></button>
    </header>
    {menuOpen&&<div className="surface android-menu-panel" role="group" aria-label={t('Додаткові дії')}>
     <button type="button" disabled={blocked} aria-current={tab==='history'?'page':undefined} onClick={()=>{if(tab==='history'){setMenuOpen(false);subview.current?.focus({preventScroll:true});}else openSubview('history');}}><span>{t('Історія')}</span><Icon name="clock"/></button>
     <button type="button" disabled={blocked} onClick={()=>{setMenuOpen(false);void changeStatus(drone);}}><span>{drone.status==='archived'?t('Відновити з архіву'):t('Додати в архів')}</span><Icon name="inventory"/></button>
     <button type="button" disabled={blocked} className="danger-action" onClick={()=>{setMenuOpen(false);void remove(drone);}}><span>{t('Видалити дрон')}</span><Icon name="trash"/></button>
    </div>}
    <div className="android-drone-card-actions">
     <button type="button" className="primary" disabled={blocked||Boolean(quickDrone)} onClick={()=>{setMessage('');setQuickDrone(drone.id);}}>{t('Записати політ')}</button>
    </div>
    <nav className="android-drone-tabs" aria-label={t('Розділи картки')}>
     {tabs.map(([id,label])=><button type="button" key={id} aria-current={tab===id?'page':undefined} onClick={()=>changeTab(id)}>{label}</button>)}
    </nav>
    {alerts}
    {tab==='inventory'&&<>
     <section className="surface android-drone-summary" aria-label={t('Огляд')}>
      <div><small>{t('Статус')}</small><span className={'drone-status android-overview-status '+drone.status}>{statusText(drone)}</span></div>
      <button ref={flightLink} type="button" className="android-drone-flight-link" disabled={blocked} onClick={()=>openSubview('flights')}>
       <span><small>{t('Наліт')}</small><span className="android-overview-flight-stats">
        <strong>{formatFlightDuration(totalSeconds)}</strong>{' '}<span><span aria-hidden="true">· </span>{flightCount}</span>
       </span></span><Icon name="chevron"/>
      </button>
     </section>
     <section className="surface android-drone-hardware" aria-label={t('Комплектація')}>
      <header className="android-drone-hardware-heading">
       <h2>{t('Комплектація')}</h2>
       <button ref={hardwareEdit} type="button" className="android-icon-action" disabled={blocked||Boolean(quickDrone)}
        aria-label={t('Редагувати картку')} title={t('Редагувати картку')}
        onClick={()=>{setMenuOpen(false);nextCardFocus.current='hardware';startDroneDraft({...drone});}}><Icon name="edit"/></button>
      </header>
      {specs.length>0?<dl className="android-specs">{specs.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>:<p>{t('Комплектацію не вказано')}</p>}
     </section>
    </>}
    {tab==='configs'&&configs}
    {tab==='notes'&&<DroneNotes active={active} drone={drone} drones={data.drones} owner={data.profile.name} onChange={onDronesChange}/>}
    {tab==='flights'&&<section ref={subview} tabIndex={-1} aria-label={t('Журнал польотів дрона')}><DroneFlights active={active} drone={drone} drones={data.drones} onChange={onDronesChange}/></section>}
    {tab==='history'&&<section ref={subview} tabIndex={-1} role="group" aria-label={t('Історія')}><BoardHistory key={drone.id} drone={drone}/></section>}
    {quickEditor}
   </div>;
  }
  if(chooseFlightDrone&&!drone)return <section className="workspace-page android-stage-page">
   <header className="android-screen-heading">
    <button type="button" className="android-icon-action" aria-label={t('Назад')} onClick={()=>setChooseFlightDrone(false)}><Icon name="back"/></button>
    <h1>{t('Записати політ')}</h1>
   </header>
   {activeDrones.length>0?<><p>{t('Оберіть борт для запису.')}</p><div className="android-row-group">{activeDrones.map(item=><button type="button" key={item.id} className="android-list-link" onClick={()=>{setChooseFlightDrone(false);setQuickFlightFromShortcut(true);setQuickDrone(item.id);}}><span><strong>{item.name}</strong><small>{item.model}</small></span><Icon name="chevron"/></button>)}</div></>:<div className="android-empty"><p>{t('Спочатку додайте активний дрон.')}</p><button type="button" onClick={()=>{setChooseFlightDrone(false);newDraft();}}>{t('Додати дрон')}</button></div>}
  </section>;
  const allSelected=(archive?data.drones.filter(item=>item.status==='archived'):activeDrones).length;
  const activeTime=activeDrones.reduce((sum,item)=>sum+flightStats(item.flights).totalSeconds,0);
  const countFormat=new Intl.PluralRules(locale).select(activeDrones.length);
  const countLabel=t(countFormat==='one'?'{0} дрон':countFormat==='few'?'{0} дрони':'{0} дронів',[activeDrones.length]);
  return <div className="workspace-page android-stage-page android-drone-list">
   <header className="android-screen-heading">
    {archive?<button type="button" className="android-icon-action" aria-label={t('Назад')} onClick={()=>changeArchive(false)}><Icon name="back"/></button>:<Quad/>}<h1>{archive?t('Архів'):t('Дрони')}</h1>
    {!archive&&<button type="button" className="android-icon-action" aria-label={t('Архів')} onClick={()=>changeArchive(true)}><Icon name="archive"/></button>}
   </header>
   {!archive&&<><p className="android-inventory-summary">{countLabel} · {formatFlightDuration(activeTime)}</p>
    <button type="button" className="android-list-link simulator-journal-entry" onClick={()=>setJournalOpen(true)}><Icon name="clock"/><strong>{t('Льотний журнал')}</strong><Icon name="chevron"/></button>
   </>}
   {allSelected>0&&<div className="android-drone-filters">
    {allSelected>0&&<input type="search" aria-label={t('Пошук у реєстрі')} placeholder={t('Пошук дронів')} value={query} onChange={event=>setQuery(event.target.value)}/>}
    {!archive&&allSelected>0&&<div className="android-drone-status-filters" role="group" aria-label={t('Фільтр за статусом')}>
     {([['all','Усі статуси'],['ready','Готові'],['maintenance','На обслуговуванні']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={status===id} onClick={()=>setStatus(id)}>{t(label)}</button>)}
    </div>}
   </div>}
   {alerts}
   {!archive&&savedDraft&&!data.drones.some(drone=>drone.id===savedDraft.drone.id)&&<div className="android-drone-card-actions">
    <button type="button" disabled={blocked} onClick={()=>resumeDraft(savedDraft)}>{t('Продовжити чернетку')}</button>
    <button type="button" onClick={()=>void deleteDraft(savedDraft)}>{t('Видалити чернетку')}</button>
   </div>}
   {recovery}
   {filtered.length>0&&<ul className="android-row-group android-drone-rows">{filtered.map(item=><li key={item.id} className="android-split-row">
    <button type="button" className="android-list-link" onClick={()=>onSelect(item.id)}>
     <DronePhoto photo={item.photo}/><span className="android-drone-row-text"><strong>{item.name}</strong><small>{item.model||t('Власна збірка')}</small>
      <span className="android-drone-row-meta"><span className={'drone-status '+item.status}>{statusText(item)}</span><small aria-label={t('Наліт')}>{stats(item)}</small></span>
     </span>
    </button>
    <button type="button" className="android-tonal-action" disabled={blocked||Boolean(quickDrone)} aria-label={t('Додати політ для {0}',[item.name])} onClick={()=>{setMessage('');setQuickDrone(item.id);}}>{t('+ Політ')}</button>
   </li>)}</ul>}
   {!filtered.length&&<div className="android-empty">
    <p>{allSelected?t('Дронів не знайдено'):archive?t('Архів порожній'):t('Додайте свій перший дрон')}</p>
    {(query||status!=='all')&&<button type="button" onClick={resetFilters}>{t('Скинути пошук')}</button>}
   </div>}
   {!archive&&<div className="android-screen-action"><button type="button" className="primary" onClick={newDraft} disabled={blocked}><Icon name="plus"/>{t('Додати дрон')}</button></div>}
   {adding&&<EditorForm className="full-screen-form android-stage-form android-add-sheet" aria-label={t('Додати дрон')} onRequestClose={()=>{setAdding(false);return true;}} onSubmit={event=>event.preventDefault()}>
    <h1>{t('Додати дрон')}</h1>
    <button type="button" onClick={()=>{setAdding(false);setCatalog(true);}}>{t('З каталогу')}</button>
    <button type="button" onClick={()=>{setAdding(false);startDroneDraft({...newDrone(),status:'ready'});}}>{t('Власна збірка')}</button>
    <button type="button" onClick={()=>setAdding(false)}>{t('Скасувати')}</button>
   </EditorForm>}
   {quickEditor}
  </div>;
 }

 return <div className="workspace-page cabinet-page">{drone?<><header className="page-heading drone-card-header"><DronePhoto photo={drone.photo}/><div><h1>{drone.name}</h1><p>{drone.model||t("Власна збірка")}</p><span className={'drone-status '+drone.status}>{droneStatuses[drone.status]}</span></div></header>{alerts}<div className="actions"><button onClick={async()=>{if(await requestLeave())onSelect('');}}>{t("Усі дрони")}</button><button disabled={blocked} onClick={async()=>{if(await requestLeave())setDraft({...drone});}}>{t("Редагувати картку")}</button><button disabled={blocked} onClick={()=>void changeStatus(drone)}>{drone.status==='archived'?t("Відновити з архіву"):t("Додати в архів")}</button><button disabled={blocked} className="danger-action" onClick={()=>void remove(drone)}>{t("Видалити дрон")}</button></div><div className="cabinet-stats drone-metrics"><div><span>{t("Наліт")}</span><strong>{formatFlightTime(flightStats(drone.flights).totalSeconds)}</strong></div><div><span>{t("Польоти")}</span><strong>{drone.flights.length}</strong></div><div><span>{t("Конфігурації")}</span><strong>{drone.snapshots.length}</strong></div></div><nav className="detail-tabs" aria-label={t("Розділи картки дрона")}>{([{id:'inventory',title:t("Огляд")},{id:'configs',title:t("Конфіги")},{id:'notes',title:t("Примітки")},{id:'flights',title:t("Польоти")}] as const).map(item=><button key={item.id} aria-pressed={tab===item.id} onClick={async()=>{if(await requestLeave()){setTab(item.id);setMessage('');}}}>{item.title}</button>)}</nav>{tab==='inventory'&&<section className="surface"><h2>{t("Паспорт та комплектація")}</h2><dl className="drone-specs"><div><dt>{t("Рама")}</dt><dd>{drone.frame||'—'}</dd></div>{Object.entries(componentFields).map(([field,label])=><div key={field}><dt>{label}</dt><dd>{drone[field as keyof typeof componentFields]||'—'}</dd></div>)}<div><dt>{t("KV моторів")}</dt><dd>{drone.motorKv??'—'}</dd></div><div><dt>{t("Додано до кабінету")}</dt><dd>{displayDate(drone.createdAt)}</dd></div><div><dt>{t("Картку оновлено")}</dt><dd>{displayDate(drone.updatedAt)}</dd></div><div><dt>{t("Серійний номер")}</dt><dd>{drone.serial||'—'}</dd></div></dl></section>}{tab==='configs'&&configs}{tab==='notes'&&<DroneNotes active={active} drone={drone} drones={data.drones} owner={data.profile.name} onChange={onDronesChange}/>} {tab==='flights'&&<DroneFlights active={active} drone={drone} drones={data.drones} onChange={onDronesChange}/>}</>:<><header className="page-heading"><div><h1>{demo?t("Демо-кабінет"):t("Мої дрони")}</h1><p>{data.profile.name||t("Локальний кабінет без реєстрації та синхронізації.")}</p></div><button className="primary" disabled={blocked} onClick={()=>setDraft(newDrone())}><Icon name="plus"/>{t("Додати дрон")}</button></header>{alerts}<div className="cabinet-stats fleet-overview"><div><span>{t("Активні дрони")}</span><strong>{activeDrones.length}</strong></div><div><span>{t("Наліт флоту · год:хв:с")}</span><strong>{formatFlightTime(activeDrones.reduce((n,d)=>n+flightStats(d.flights).totalSeconds,0))}</strong></div></div><div className="actions"><button onClick={()=>{setArchive(!archive);setStatus('all');setQuery('');}}>{archive?t("Активні дрони"):t("Архів")}</button><button onClick={()=>{setOwnerName(data.profile.name);setProfileOpen(!profileOpen);}}>{t("Профіль власника")}</button></div>{profileOpen&&<EditorForm onRequestClose={closeProfile} className="full-screen-form surface" onSubmit={async e=>{e.preventDefault();if(await onSave({...data,profile:{...data.profile,name:ownerName.trim()}})){setProfileOpen(false);setMessage(t("Профіль збережено."));}else setError(t("Не вдалося зберегти профіль."));}}><label>{t("Ім’я власника / назва команди")}<input maxLength={120} value={ownerName} onChange={e=>setOwnerName(e.target.value)}/></label><div className="actions"><button className="primary">{t("Зберегти профіль")}</button><button type="button" onClick={closeProfile}>{t("Скасувати")}</button></div></EditorForm>}<div className="inventory-toolbar"><label>{t("Пошук у реєстрі")}<input placeholder={t("Назва, модель або серійний номер")} value={query} onChange={e=>setQuery(e.target.value)}/></label>{!archive&&<label>{t("Статус")}<select aria-label={t("Статус")} value={status} onChange={e=>setStatus(e.target.value)}><option value="all">{t("Усі статуси")}</option><option value="ready">{t("Готовий до польоту")}</option><option value="maintenance">{t("На обслуговуванні")}</option></select></label>}<label>{t("Сортування")}<select aria-label={t("Сортування")} value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">{t("Нещодавно використані")}</option><option value="name">{t("Назва")}</option><option value="flight">{t("Наліт")}</option><option value="added">{t("Дата додавання")}</option></select></label></div>{data.drones.find(d=>d.id===quickDrone)&&<DroneFlights key={quickDrone} compact active={active} drone={data.drones.find(d=>d.id===quickDrone)!} drones={data.drones} onChange={onDronesChange} onClose={()=>setQuickDrone('')}/>}<section className="surface inventory-list"><h2>{archive?t("Архів"):t('Список дронів')}</h2><div className="inventory-table-wrap"><table className="inventory-table"><thead><tr><th>{t("Дрон")}</th><th>{t("Статус")}</th><th>{t("Наліт · год:хв:с")}</th><th>{t("Дії")}</th></tr></thead><tbody>{filtered.map(d=><tr key={d.id}><td><div className="drone-list-identity"><DronePhoto photo={d.photo}/><div><button className="drone-link" onClick={()=>onSelect(d.id)}>{d.name}</button><small>{d.model||t("Власна збірка")}</small></div></div></td><td><span className={'drone-status '+d.status}>{droneStatuses[d.status]}</span></td><td>{formatFlightTime(flightStats(d.flights).totalSeconds)}</td><td><button disabled={blocked||Boolean(quickDrone)} onClick={()=>setQuickDrone(d.id)} aria-label={t("Додати політ для {0}",[d.name])}>{t("+ Політ")}</button></td></tr>)}</tbody></table></div>{!filtered.length&&<div className="empty"><h2>{data.drones.length?t("Нічого не знайдено"):t("Ваш флот починається тут")}</h2><p>{data.drones.length?t("Змініть запит або статус."):t("Додайте перший дрон і зберігайте його історію.")}</p>{data.drones.length?<button onClick={()=>{setQuery('');setStatus('all');}}>{t("Скинути пошук")}</button>:<button disabled={blocked} onClick={()=>setDraft(newDrone())}>{t("Додати перший дрон")}</button>}</div>}</section>{!isMobile&&<BackupPanel data={data} demo={demo} blocked={blocked} onRestore={onSave}/>}{recovery}</>}<footer>{demo?t("Демо-простір: зміни зберігаються тільки в пам’яті."):t("Дані залишаються на цьому пристрої. Регулярно зберігайте ZIP-копію.")}</footer></div>;
}
