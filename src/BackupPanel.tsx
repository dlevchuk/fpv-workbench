import {useRef,useState} from 'react';
import {documents,resetAndroidWorkspace} from './storage';
import {cabinetKey,placesKey,channelsKey,type RestoreExtras} from './workspace-store';
import {decodeCabinet,emptyCabinet,type CabinetData} from './inventory-store';
import {decodePlaces} from './weather-locations';
import {t,locale} from './i18n.ts';
import {isAndroid,isIOS,isMobile,useAndroidBackGuard} from './android';
import {openBinary,readPhoto,saveBinary} from './files';
import {createBackup,parseBackup,restoreBackup,validateBackupPhotos,type BackupPreview} from './backup';
import {validateChannels} from './backup-format';
import {zipLimit} from './zip';
import {Icon} from './Icon';
import {confirmAction,promptAction} from './AndroidDialogs';

type Props={
 data:CabinetData;
 demo?:boolean;
 blocked:boolean;
 onRestore:(data:CabinetData,restore?:boolean,extras?:RestoreExtras)=>Promise<boolean>;
 onRecordAchievement?:(id:string)=>Promise<boolean>;
};

export function BackupPanel({data,demo=false,blocked,onRestore,onRecordAchievement}:Props){
 const input=useRef<HTMLInputElement>(null);
 const busyLock=useRef(false);
 const [preview,setPreview]=useState<(BackupPreview&{externalZip:boolean})|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');

 useAndroidBackGuard(isMobile,()=>{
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
   if(await saveBinary(bytes,name,share)){
    setMessage(t("ZIP-копію створено."));
    if(!demo&&!share)await onRecordAchievement?.('backup-exported');
   }
  },t("Помилка експорту."));
 }

 async function showPreview(next:BackupPreview,pickedFile=false){
  await validateBackupPhotos(next);
  const externalZip=pickedFile&&next.date!==null;
  if(externalZip&&!isIOS&&!demo&&!blocked)await onRecordAchievement?.('backup-verified');
  setPreview({...next,externalZip});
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
  if(!isMobile){input.current?.click();return;}
  return run(async()=>{
   const bytes=await openBinary('archive');
   if(!bytes)return;
   setPreview(null);
   await showPreview(parseBackup(bytes,true),true);
  },t("Файл недоступний."));
 }

 function restore(){
  if(!preview||busyLock.current)return;
  const chosen=preview;
  return run(async()=>{
   if(!await confirmAction({
    title:t("Підтвердити відновлення"),
    message:t("Повністю замінити кабінет даними з копії? Поточний стан буде збережено у внутрішній резервній копії."),
    confirmLabel:t("Підтвердити відновлення"),destructive:true,
   }))return;
   let extras:RestoreExtras|undefined;
   if(chosen.places!==null&&chosen.channels!==null){
    const [expectedPlaces,expectedChannels]=demo?[null,null]:await Promise.all([documents.read(placesKey),documents.read(channelsKey)]);
    extras={places:chosen.places,channels:chosen.channels,expectedPlaces,expectedChannels};
   }
   if(await restoreBackup(chosen,demo,next=>onRestore(chosen.externalZip&&!demo?{
    ...next,profile:{...next.profile,achievementUnlocks:[...new Set([...(next.profile.achievementUnlocks??[]),'backup-verified','backup-restored'])]},
   }:next,true,extras))){
    setPreview(null);
    setMessage(t("Кабінет відновлено."));
    if(!demo)window.location.reload();
   }
  },t("Відновлення не виконано."));
 }

 function reset(){
  return run(async()=>{
   if(!await confirmAction({
    title:t('Скинути дані'),
    message:t('Перед скиданням створіть ZIP-копію кнопкою вище. Продовжити?'),
    destructive:true,
   }))return;
   const value=await promptAction({
    title:t('Підтвердьте видалення'),
    message:t('Для видалення всіх даних введіть ВИДАЛИТИ'),
    inputLabel:t('Підтвердьте видалення'),
    expectedValue:'ВИДАЛИТИ',
    confirmLabel:t('Скинути дані'),destructive:true,
   });
   if(value!=='ВИДАЛИТИ')return;
   await resetAndroidWorkspace();window.location.reload();
  },t('Не вдалося завершити скидання.'));
 }

 return <section className="backup-panel" aria-label={t("Резервні копії")} aria-busy={busy}>
  {isMobile
   ? <div className="settings-group backup-primary">
      <p className="settings-caption">{t("Збережіть копію або відновіть дані з файлу.")}</p>
      <button type="button" className="primary settings-primary" disabled={busy||blocked} onClick={()=>void backup()}><Icon name="download"/>{t("Створити ZIP-копію")}</button>
      <div className="settings-card settings-nav">
       <button type="button" aria-labelledby="backup-restore-title" disabled={busy} onClick={()=>void pick()}><Icon name="upload"/><span><strong id="backup-restore-title">{t("Відновити з файлу")}</strong><small>{t("Перегляд копії перед заміною даних")}</small></span><Icon name="chevron"/></button>
      </div>
     </div>
   : <>
      <div className="actions">
       <button disabled={busy||blocked} onClick={()=>void backup()}>{t("Експорт ZIP")}</button>
       <button disabled={busy} onClick={()=>void pick()}>{t("Відновити з копії")}</button>
      </div>
      {!demo&&<button disabled={busy} onClick={()=>void rollback()}>{t('Попередній стан')}</button>}
     </>}
  <input hidden ref={input} type="file" accept=".zip,.json,application/zip,application/json" aria-label={t("Відновити резервну копію кабінету")} onChange={event=>{
   const file=event.target.files?.[0];
   event.target.value='';
   if(file)void run(async()=>{
    setPreview(null);
    if(file.size>zipLimit)throw new Error(t("Копія перевищує 25 MiB."));
    await showPreview(parseBackup(new Uint8Array(await file.arrayBuffer())),true);
   },t("Помилка імпорту."));
  }}/>
  {error&&<p className="warning" role="alert">{error}</p>}
  {message&&<p role="status">{message}</p>}
  {preview&&<section className={isMobile?"settings-card settings-inset backup-preview":"surface"} aria-label={t("Перегляд резервної копії")}>
   <h2>{t("Перегляд резервної копії")}</h2>
   <p>{preview.date?new Date(preview.date).toLocaleString(locale):t("Старий JSON · без місць і параметрів каналів")}</p>
   <p>{t("Дрони:")} {preview.data.drones.length} {t("· Конфігурації:")} {preview.data.drones.reduce((n,d)=>n+d.snapshots.length,0)} {t("· Примітки:")} {preview.data.drones.reduce((n,d)=>n+d.noteCommits.length,0)} {t("· Польоти:")} {preview.data.drones.reduce((n,d)=>n+d.flights.length,0)} {t("· Фото:")} {Object.keys(preview.photos).length}</p>
   <div className="actions">
    <button className="primary" disabled={busy} onClick={()=>void restore()}>{t("Підтвердити відновлення")}</button>
    <button disabled={busy} onClick={()=>setPreview(null)}>{t("Скасувати")}</button>
   </div>
  </section>}
  {isMobile&&<div className="settings-card settings-nav backup-secondary">
    <button type="button" aria-labelledby="backup-share-title" disabled={busy||blocked} onClick={()=>void backup(true)}><Icon name="external"/><span><strong id="backup-share-title">{t("Поділитися ZIP")}</strong><small>{t(isIOS?"Через системне меню":"Через системне меню Android")}</small></span><Icon name="chevron"/></button>
    <button type="button" aria-labelledby="backup-rollback-title" disabled={busy} onClick={()=>void rollback()}><Icon name="clock"/><span><strong id="backup-rollback-title">{t("Попередній стан")}</strong><small>{t("Копія, створена перед відновленням")}</small></span><Icon name="chevron"/></button>
   </div>}
  {isAndroid&&<section className="settings-group backup-danger" aria-labelledby="backup-delete">
    <h2 id="backup-delete">{t("Видалення даних")}</h2>
    <div className="settings-card settings-inset">
     <p className="settings-caption">{t("Зовнішні ZIP-файли не видаляються.")}</p>
     <button type="button" className="danger-action" disabled={busy} onClick={()=>void reset()}><Icon name="trash"/>{t("Скинути дані")}</button>
    </div>
   </section>}
 </section>;
}
