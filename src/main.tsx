import {clearDemoPhotos} from './files';
import {t} from './i18n.ts';
import {isAndroid,useAndroidBack,minimizeAndroid,requestLeave,dispatchAndroidBack} from './android';
import {placesKey,channelsKey,type RestoreExtras} from './workspace-store';
import {BackupPanel} from './BackupPanel';
import {earnedAchievementIds,getAchievements,isAchievementId,mergeAchievementUnlocks} from './achievements';
import {androidBackDestination} from './navigation';
import {useAndroidShortcuts} from './android-shortcuts';
import {lastOpenedActiveDrone,type AndroidShortcut} from './shortcut-links';
import {commitDocuments,documents,readDocument} from './storage';
import React, { useCallback,useEffect,useLayoutEffect,useRef,useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Workbench, type Page, type DemoStep } from './Workbench';
import { Cabinet } from './Cabinet';
import {parseRegistrySort,registrySortKey,type RegistrySort} from './registry-sort';
import { ConfigVault } from './ConfigVault';
import { decodeCabinet, emptyCabinet, encodeCabinet, storageKey, type CabinetData, type Drone } from './inventory-store';
import { createDemoCabinet } from './demo';
import './style.css';

async function readInitial() {
  try {
    const raw = await readDocument(storageKey,value=>decodeCabinet(value,isAndroid));
    const data=raw?decodeCabinet(raw,isAndroid):emptyCabinet();
    if(!isAndroid&&raw&&(Array.isArray(JSON.parse(raw))||JSON.parse(raw).version===2)){const migrated=encodeCabinet(data);try{await commitDocuments([{key:storageKey,value:migrated,expected:raw}],true);return {data,raw:migrated,error:''};}catch(e){if((e as {code?:string}).code!=='CONFLICT')throw e;const latest=await documents.read(storageKey);if(!latest||JSON.parse(latest).version!==3)throw e;return {data:decodeCabinet(latest),raw:latest,error:''};}}
    return {data,raw,error:''};
  } catch {
    return { data: emptyCabinet(), raw: null, error: t("Не вдалося прочитати кабінет. Дані не перезаписано. Відновіть резервну копію або перевірте доступ до сховища.") };
  }
}
function App() {
  const [data, setData] = useState(emptyCabinet);
  const [registrySort,setRegistrySort]=useState<RegistrySort>(()=>{
    try{return isAndroid?parseRegistrySort(localStorage.getItem(registrySortKey)):'recent';}catch{return 'recent';}
  });
  const [registrySortError,setRegistrySortError]=useState('');
  function changeRegistrySort(next:RegistrySort){
    try{localStorage.setItem(registrySortKey,next);setRegistrySort(next);setRegistrySortError('');}
    catch{setRegistrySortError(t('Не вдалося зберегти сортування.'));}
  }
  const [ready,setReady]=useState(false);
  const [saving,setSaving]=useState(false);
  const [achievementNotice,setAchievementNotice]=useState(0);
  const dismissAchievementNotice=useCallback(()=>setAchievementNotice(0),[]);
  const savingLock=useRef(false);
  const [demo, setDemo] = useState(() => !isAndroid && new URLSearchParams(window.location.search).get('demo') === '1');
  const [demoData, setDemoData] = useState(createDemoCabinet);
  const [demoError, setDemoError] = useState('');
  const [demoRevision, setDemoRevision] = useState(0);
  const activeData = demo ? demoData : data;
  const [error, setError] = useState('');
  const [page, setPage] = useState<Page>('cabinet');
  const [selected, setSelected] = useState('');
  const [snapshot, setSnapshot] = useState('');
  const [vaultEntry,setVaultEntry]=useState({create:false,revision:0});
  const [cabinetHome,setCabinetHome]=useState(0);
  const [initialShortcut,setInitialShortcut]=useState<AndroidShortcut>();
  const openedByShortcut=useRef<string|undefined>(undefined);
  const [cabinetTab,setCabinetTab]=useState<'inventory'|'configs'>('inventory');
  const [demoAction,setDemoAction]=useState(0);
  const [demoStep,setDemoStep]=useState<DemoStep>('drone');
  const previousRaw = useRef<string|null>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(()=>{
    if(demo||ready)return;
    let cancelled=false;
    void readInitial().then(initial=>{if(cancelled)return;setData(initial.data);previousRaw.current=initial.raw;setError(initial.error);setBlocked(Boolean(initial.error));setReady(true);});
    return ()=>{cancelled=true;};
  },[demo,ready]);
  async function commit(next: CabinetData, restore = false, extras?:RestoreExtras) {
    if (demo) {
      try { setDemoData(decodeCabinet(encodeCabinet(next))); setDemoError(''); return true; }
      catch (e) { setDemoError(e instanceof Error ? e.message : t("Не вдалося оновити демо.")); return false; }
    }
    if(savingLock.current){setError(t("Зачекайте завершення поточного збереження."));return false;}
    savingLock.current=true;setSaving(true);
    try {
      if (blocked && !restore) throw new Error(t("Збереження заблоковане, щоб не перезаписати непрочитані дані. Скористайтеся відновленням резервної копії."));
      const expected = restore && blocked ? await documents.read(storageKey) : previousRaw.current;
      const priorIds = new Set([...(data.profile.achievementUnlocks ?? []), ...earnedAchievementIds(data)]);
      const unlocks = mergeAchievementUnlocks(next,[...priorIds]);
      const gained = unlocks.filter(id=>isAchievementId(id)&&!priorIds.has(id)).length;
      if(unlocks.length) next = {...next, profile:{...next.profile, achievementUnlocks:unlocks}};
      const raw = encodeCabinet(next);
      if(restore){
        const changes=[{key:storageKey,value:raw,expected}];
        if(extras)changes.push(
          {key:placesKey,value:extras.places,expected:extras.expectedPlaces},
          {key:channelsKey,value:extras.channels,expected:extras.expectedChannels},
        );
        await commitDocuments(changes,true);
      }else await documents.write(storageKey,raw,expected);
      previousRaw.current = raw;
      setData(next); setError(''); setBlocked(false);
      if(isAndroid && gained) setAchievementNotice(gained);
      return true;
    } catch (e) {
      setError(e instanceof DOMException && e.name === 'QuotaExceededError' ? t("Сховище браузера переповнене. Дані не збережено; експортуйте кабінет для резервної копії.") : e instanceof Error ? e.message : t("Не вдалося зберегти дані."));
      return false;
    } finally {savingLock.current=false;setSaving(false);}
  }
  async function recordAchievement(id:string) {
    if(demo||blocked||!isAchievementId(id))return false;
    if((data.profile.achievementUnlocks??[]).includes(id))return true;
    return commit({...data, profile:{...data.profile, achievementUnlocks:[...(data.profile.achievementUnlocks??[]), id]}});
  }
  function goBack() {
    const destination=androidBackDestination(page,selected);
    if(destination){setSelected(destination.selected);setCabinetTab('inventory');setPage(destination.page);}
    else minimizeAndroid();
  }
  useAndroidBack(goBack,()=>!savingLock.current);
  useAndroidShortcuts(ready,action=>{void openShortcut(action);});
  async function openShortcut(action:AndroidShortcut) {
    if(savingLock.current||!(await requestLeave())||savingLock.current)return;
    const target=action==='last-drone'?lastOpenedActiveDrone(data.drones)?.id:undefined;
    openedByShortcut.current=target;
    setInitialShortcut(action);
    setSelected(target??'');
    setCabinetTab('inventory');setCabinetHome(home=>home+1);setPage('cabinet');
  }
  function pressBack() {
    if(!savingLock.current)dispatchAndroidBack(goBack);
  }
  useEffect(()=>{
    const isShortcutVisit=Boolean(selected)&&openedByShortcut.current===selected;
    openedByShortcut.current=undefined;
    if(!selected||demo||!ready||blocked||isShortcutVisit)return;
    const current=data.drones.find(d=>d.id===selected);
    if(current)void commit({...data,drones:data.drones.map(d=>d.id===selected?{...d,lastOpenedAt:new Date().toISOString()}:d)});
  },[selected]);
  useLayoutEffect(()=>{document.querySelectorAll<HTMLElement>('.editor-content').forEach(el=>{el.scrollTop=0;el.scrollLeft=0;});window.scrollTo(0,0);},[page,selected,cabinetTab,demoAction,demo,ready]);
  function updateDrones(drones: Drone[]) { return commit({ ...activeData, drones }); }
  async function navigate(next: Page) { if(savingLock.current||!(await requestLeave())||savingLock.current)return; if (next === 'cabinet') {setSelected('');setCabinetTab('inventory');if(isAndroid){setInitialShortcut(undefined);setCabinetHome(home=>home+1);}} setPage(next); }
  function openConfigs(id:string,snapshotId='',create=false) {
    if(isAndroid)setVaultEntry(entry=>({create,revision:entry.revision+1}));
    setSelected(id);setSnapshot(snapshotId);setPage('vault');
  }
  function showDemoStep(step:DemoStep) {
    if(!demo)return;
    const drone=activeData.drones.find(d=>d.snapshots.length>=2);
    if(!drone){setDemoError(t("Для сценарію потрібен дрон із двома snapshot. Скиньте демо, щоб відновити приклади."));return;}
    setDemoAction(n=>n+1);setDemoStep(step);setDemoError('');setSelected(drone.id);setCabinetTab(step==='history'?'configs':'inventory');
    setSnapshot(step==='compare'?drone.snapshots[drone.snapshots.length-1].id:'');setPage(step==='compare'?'vault':'cabinet');
  }
  async function changeDemo() {
    if(isAndroid||!(await requestLeave()))return;
    clearDemoPhotos();
    const next = !demo;
    const url = new URL(window.location.href);
    if (next) url.searchParams.set('demo', '1'); else url.searchParams.delete('demo');
    window.history.replaceState(null, '', url);
    setDemo(next); setDemoStep('drone');setCabinetTab('inventory');setPage('cabinet'); setSelected(''); setSnapshot('');
  }
  function resetDemo() {
    if (!demo || !confirm(t("Відновити початковий демо-набір? Зміни в демо буде скинуто; особистий кабінет не зміниться."))) return;
    clearDemoPhotos();setDemoData(createDemoCabinet()); setDemoError(''); setDemoRevision(n => n + 1);
    setDemoStep('drone');setCabinetTab('inventory');setPage('cabinet'); setSelected(''); setSnapshot('');
  }
  if(!demo&&!ready)return <div className="loading-workspace" role="status">{t("Завантаження кабінету…")}</div>;
  return <Workbench registrySort={registrySort} registrySortError={registrySortError} onRegistrySortChange={changeRegistrySort} saving={saving} key={demo ? `demo-${demoRevision}` : 'personal'} page={page} onNavigate={navigate} onBack={pressBack} backups={<BackupPanel data={data} blocked={blocked} onRestore={commit} onRecordAchievement={recordAchievement}/>} achievementViews={isAndroid?getAchievements(data):[]} achievementNotice={achievementNotice} onDismissAchievementNotice={dismissAchievementNotice} notice={demo ? demoError : error}
    demoStep={demoStep} onDemoStep={showDemoStep} demo={demo} onToggleDemo={changeDemo} onResetDemo={resetDemo}
    cabinet={<Cabinet key={`${isAndroid?cabinetHome:selected}-${cabinetTab}-${demoAction}`} active={page==='cabinet'} registrySort={registrySort} initialTab={cabinetTab} data={activeData} initialShortcut={initialShortcut} selectedId={selected} onBack={pressBack} onSelect={id=>{setInitialShortcut(undefined);setSelected(id);setCabinetTab('inventory');}} demo={demo}
      onSave={commit} onDronesChange={updateDrones} onOpenConfigs={openConfigs} blocked={!demo && blocked}/>}
    vault={<ConfigVault key={`${selected}-${demoAction}-${vaultEntry.revision}`} startCreating={isAndroid&&vaultEntry.create} active={page==='vault'} drones={activeData.drones} selectedId={selected} snapshotId={snapshot}
      onSelect={id => {setSelected(id); setSnapshot('');}} onChange={updateDrones}
      onOpenCabinet={async id => {if(!(await requestLeave()))return;setSelected(id);setCabinetTab('inventory');setPage('cabinet');}}/>}/>

}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
