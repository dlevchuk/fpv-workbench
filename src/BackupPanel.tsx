import {useRef,useState} from 'react';
import {documents,resetAndroidWorkspace} from './storage';
import {cabinetKey,placesKey,channelsKey,type RestoreExtras} from './workspace-store';
import {decodeCabinet,emptyCabinet,type CabinetData} from './inventory-store';
import {decodePlaces} from './weather-locations';
import {t,locale} from './i18n.ts';
import {isAndroid,useAndroidBackGuard} from './android';
import {openBinary,readPhoto,saveBinary} from './files';
import {createBackup,parseBackup,restoreBackup,validateBackupPhotos,type BackupPreview} from './backup';
import {validateChannels} from './backup-format';
import {zipLimit} from './zip';

type Props={
 data:CabinetData;
 demo?:boolean;
 blocked:boolean;
 onRestore:(data:CabinetData,restore?:boolean,extras?:RestoreExtras)=>Promise<boolean>;
};

export function BackupPanel({data,demo=false,blocked,onRestore}:Props){
 const input=useRef<HTMLInputElement>(null);
 const busyLock=useRef(false);
 const [preview,setPreview]=useState<BackupPreview|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');

 useAndroidBackGuard(isAndroid,()=>{
  if(busyLock.current)return false;
  if(preview){setPreview(null);return true;}
 });

 async function run(operation:()=>Promise<void>,fallback:string){
  if(busyLock.current)return;
  busyLock.current=true;
  setBusy(true);
  setError('');
  setMessage('');
  try{await operation();}
  catch(e){setError(e instanceof Error?e.message:fallback);}
  finally{busyLock.current=false;setBusy(false);}
 }

 function backup(share=false){
  return run(async()=>{
   const bytes=await createBackup(data,demo);
   const name=`fpv-workbench-${demo?'demo-':''}${new Date().toISOString().slice(0,10)}.zip`;
   if(await saveBinary(bytes,name,share))setMessage(t("ZIP-копію створено."));
  },t("Помилка експорту."));
 }

 async function showPreview(next:BackupPreview){
  await validateBackupPhotos(next);
  setPreview(next);
 }

 function rollback(){
  return run(async()=>{
   setPreview(null);
   const [raw,places,channels,date]=await Promise.all([
    documents.read('backup:'+cabinetKey),documents.read('backup:'+placesKey),
    documents.read('backup:'+channelsKey),documents.read('backup:date'),
   ]);
   if(!date)throw new Error(t('Попередньої копії ще немає.'));
   const restored=raw===null?emptyCabinet():decodeCabinet(raw,isAndroid);
   decodePlaces(places??'[]');
   validateChannels(channels??'null');
   const photos:Record<string,Uint8Array>={};
   for(const {photo} of restored.drones){
    if(photo&&!photos[photo.id])photos[photo.id]=await readPhoto(photo.id);
   }
   await showPreview({data:restored,photos,places:places??'[]',channels:channels??'null',date});
  },t('Відновлення не виконано.'));
 }

 function pick(){
  if(!isAndroid){input.current?.click();return;}
  return run(async()=>{
   const bytes=await openBinary('archive');
   if(!bytes)return;
   setPreview(null);
   await showPreview(parseBackup(bytes,true));
  },t("Файл недоступний."));
 }

 function restore(){
  if(!preview||busyLock.current||!confirm(t("Повністю замінити кабінет даними з копії? Поточний стан буде збережено у внутрішній резервній копії.")))return;
  const chosen=preview;
  return run(async()=>{
   let extras:RestoreExtras|undefined;
   if(chosen.places!==null&&chosen.channels!==null){
    const [expectedPlaces,expectedChannels]=demo?[null,null]:await Promise.all([documents.read(placesKey),documents.read(channelsKey)]);
    extras={places:chosen.places,channels:chosen.channels,expectedPlaces,expectedChannels};
   }
   if(await restoreBackup(chosen,demo,next=>onRestore(next,true,extras))){
    setPreview(null);
    setMessage(t("Кабінет відновлено."));
    if(!demo)window.location.reload();
   }
  },t("Відновлення не виконано."));
 }

 return <section className="backup-panel" aria-label={t("Резервні копії")} aria-busy={busy}>
  <div className="actions">
   <button disabled={busy||blocked} onClick={()=>void backup()}>{t(isAndroid?"Створити ZIP-копію":"Експорт ZIP")}</button>
   <button disabled={busy} onClick={()=>void pick()}>{t(isAndroid?"Відновити з файлу":"Відновити з копії")}</button>
  </div>
  {isAndroid
   ? <details>
      <summary>{t("Додаткові дії")}</summary>
      <div className="actions">
       <button disabled={busy||blocked} onClick={()=>void backup(true)}>{t("Поділитися ZIP")}</button>
       <button disabled={busy} onClick={()=>void rollback()}>{t('Попередній стан')}</button>
      </div>
     </details>
   : !demo&&<button disabled={busy} onClick={()=>void rollback()}>{t('Попередній стан')}</button>}
  {isAndroid&&<div className="android-reset-action">
   <button className="danger-action" disabled={busy} onClick={()=>void run(async()=>{
    if(!confirm(t('Перед скиданням створіть ZIP-копію кнопкою вище. Продовжити?')))return;
    if(prompt(t('Для видалення всіх даних введіть ВИДАЛИТИ'))!=='ВИДАЛИТИ')return;
    await resetAndroidWorkspace();window.location.reload();
   },t('Не вдалося завершити скидання.'))}>{t('Скинути дані')}</button>
  </div>}
  <input hidden ref={input} type="file" accept=".zip,.json,application/zip,application/json" aria-label={t("Відновити резервну копію кабінету")} onChange={event=>{
   const file=event.target.files?.[0];
   event.target.value='';
   if(file)void run(async()=>{
    setPreview(null);
    if(file.size>zipLimit)throw new Error(t("Копія перевищує 25 MiB."));
    await showPreview(parseBackup(new Uint8Array(await file.arrayBuffer())));
   },t("Помилка імпорту."));
  }}/>
  {error&&<p className="warning" role="alert">{error}</p>}
  {message&&<p role="status">{message}</p>}
  {preview&&<section className="surface" aria-label={t("Перегляд резервної копії")}>
   <h2>{t("Перегляд резервної копії")}</h2>
   <p>{preview.date?new Date(preview.date).toLocaleString(locale):t("Старий JSON · без місць і параметрів каналів")}</p>
   <p>{t("Дрони:")} {preview.data.drones.length} {t("· Конфігурації:")} {preview.data.drones.reduce((n,d)=>n+d.snapshots.length,0)} {t("· Примітки:")} {preview.data.drones.reduce((n,d)=>n+d.noteCommits.length,0)} {t("· Польоти:")} {preview.data.drones.reduce((n,d)=>n+d.flights.length,0)} {t("· Фото:")} {Object.keys(preview.photos).length}</p>
   <div className="actions">
    <button className="primary" disabled={busy} onClick={()=>void restore()}>{t("Підтвердити відновлення")}</button>
    <button disabled={busy} onClick={()=>setPreview(null)}>{t("Скасувати")}</button>
   </div>
  </section>}
 </section>;
}
