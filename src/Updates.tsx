import {useEffect,useRef,useState} from 'react';
import {Quad} from './Quad';
import {Icon} from './Icon';
import {App} from '@capacitor/app';
import {t,locale} from './i18n';

import {releaseApk,releasePage,releaseTag} from './release-assets';
import {updateInstaller} from './update-installer';

type Release={tag_name:string;prerelease:boolean;draft:boolean;published_at:string;body:string;assets:unknown};
type Prepared={tag:string;build:string;state:'ready'|'permission'|'installer'};
const channelKey='fpv-workbench:updates-preview:v1';
function previewEnabled(){
 try{return localStorage.getItem(channelKey)==='true';}catch{return false;}
}
import {compareVersions} from './versions';
export function Updates({about=false}:{about?:boolean}){
 const [info,setInfo]=useState<{version:string;build:string}|null>(null);
 const [preview,setPreview]=useState(previewEnabled),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [updating,setUpdating]=useState(false),[installError,setInstallError]=useState('');
 const [prepared,setPrepared]=useState<Prepared|null>(null);
 const mounted=useRef(true),installLock=useRef(false);
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
 const [result,setResult]=useState<{release:Release|null;date:number;preview:boolean}|null>(null);
 useEffect(()=>{void App.getInfo().then(setInfo).catch(()=>setError(t('Не вдалося прочитати версію.')));},[]);
 async function check(){
  if(!info||busy||installLock.current)return;setBusy(true);setError('');setResult(null);setPrepared(null);setInstallError('');
  try{
   const response=await fetch('https://api.github.com/repos/dlevchuk/fpv-workbench/releases?per_page=100',{headers:{Accept:'application/vnd.github+json'},credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!response.ok){
    const reset=response.headers.get('x-ratelimit-reset');
    throw new Error(response.status===403||response.status===429?t('Ліміт запитів GitHub. Спробуйте пізніше.')+(reset?' '+new Date(Number(reset)*1000).toLocaleString(locale):''):t('Сервіс оновлень недоступний.'));
   }
   const raw:unknown=await response.json();if(!Array.isArray(raw))throw new Error(t('Некоректна відповідь сервісу.'));
   const releases=(raw as Release[]).filter(r=>typeof r?.tag_name==='string'&&r.tag_name.length<=80&&releaseTag.test(r.tag_name)&&r.draft===false&&(r.prerelease===false||(preview&&r.prerelease===true))&&Array.isArray(r.assets));
   releases.sort((a,b)=>compareVersions(b.tag_name,a.tag_name));
   setResult({release:releases[0]??null,date:Date.now(),preview});
  }catch(e){setError(e instanceof Error?e.message:t('Сервіс оновлень недоступний.'));}
  finally{setBusy(false);}
 }
 async function install(tag:string,action:'download'|'settings'|'install'){
  if(installLock.current||busy)return;
  installLock.current=true;setUpdating(true);setInstallError('');
  try{
   if(action==='settings'){await updateInstaller.openInstallSettings({tag});return;}
   const candidate=action==='download'?{tag,build:(await updateInstaller.prepare({tag})).build}:prepared;
   if(!mounted.current||!candidate||candidate.tag!==tag)return;
   setPrepared({...candidate,state:'ready'});
   if(document.visibilityState!=='visible')return;
   const {needsPermission}=await updateInstaller.install({tag});
   if(mounted.current)setPrepared({...candidate,state:needsPermission?'permission':'installer'});
  }catch(error){
   if(!mounted.current)return;
   const invalid=(error as {code?:string}|null)?.code==='UPDATE_INVALID';
   setInstallError(t(invalid?'APK не пройшов перевірку. Встановлення не розпочато.':'Не вдалося підготувати оновлення. Повторіть або відкрийте реліз.'));
   if(action!=='settings')setPrepared(null);
  }finally{installLock.current=false;if(mounted.current)setUpdating(false);}
 }
 const version=info?[info.version,info.build&&`(${info.build})`].filter(Boolean).join(' '):'—';
 if(about)return <section className="workspace-page settings-page" aria-label={t('Про застосунок')}>
  <div className="settings-card settings-inset settings-about"><Quad/><div><strong>Quadlog</strong><p className="settings-caption">{t("FPV журнал")}</p><p className="settings-caption">{version}</p></div></div>
  {error&&<p role="alert">{error}</p>}
  <a className="settings-link" href="https://github.com/dlevchuk/fpv-workbench" target="_blank" rel="noreferrer"><Icon name="external"/>{t('Репозиторій GitHub')}</a>
 </section>;
 const release=result?.release;
 const newer=release&&info&&compareVersions(release.tag_name,info.version)>0;
 const apk=release?releaseApk(release.tag_name,release.assets):null;
 const ready=prepared?.tag===release?.tag_name?prepared:null;
 const notes=typeof release?.body==='string'?release.body.trim():'';
 return <section className="workspace-page settings-page" aria-label={t('Оновлення')}>
  <section className="settings-group" aria-labelledby="update-version">
   <h2 id="update-version">{t('Встановлена версія')}</h2>
   <div className="settings-card settings-inset settings-about"><Quad/><div><strong>Quadlog</strong><p className="settings-caption">{version}</p></div></div>
  </section>
  <section className="settings-group" aria-labelledby="update-check">
   <h2 id="update-check">{t('Перевірка')}</h2>
   <div className="settings-card settings-inset" aria-live="polite">
    {error?<p className="warning" role="alert">{error}</p>
     :result?<><strong>{!release?t('У цьому каналі ще немає релізів.'):newer?release.tag_name:t('Встановлено актуальну версію.')}</strong>
      <p className="settings-caption">{t('Остання перевірка')} · {new Date(result.date).toLocaleString(locale)} · {result.preview?'Preview':t('Стабільний')}</p>
      {newer&&<>{release.published_at&&<p className="settings-caption">{new Date(release.published_at).toLocaleDateString(locale)}</p>}
       {apk&&<p className="settings-caption">{t('Розмір APK: {0} МБ',[new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(apk.size/1_000_000)])}</p>}
       {notes&&<p className="preserve-lines">{notes.length>480?notes.slice(0,480)+'…':notes}</p>}
       {apk&&<button className="primary" disabled={updating} onClick={()=>void install(release.tag_name,ready?'install':'download')}>
        <Icon name="download"/>{t(updating?'Завантажуємо або перевіряємо…':ready?'Відкрити встановлення':'Завантажити й встановити')}
       </button>}
       {ready&&<p className="settings-caption">{t('Перевірена збірка: {0}',[ready.build])}</p>}
       {ready?.state==='permission'&&<><p>{t('Дозвольте встановлення з цього застосунку в Android, потім поверніться і відкрийте встановлення.')}</p>
        <button disabled={updating} onClick={()=>void install(release.tag_name,'settings')}>{t('Налаштування дозволу Android')}</button></>}
       {ready?.state==='installer'&&<p>{t('Підтвердьте оновлення в системному вікні Android.')}</p>}
       {installError&&<p className="warning" role="alert">{installError}</p>}
       <a className="settings-link" href={releasePage(release.tag_name)} target="_blank" rel="noreferrer"><Icon name="external"/>{t('Відкрити реліз на GitHub')}</a>
      </>}
     </>:<><strong>{t(busy?'Перевіряємо…':'Ще не перевіряли')}</strong><p className="settings-caption">{t('Перевірка запускається вручну.')}</p></>}
   </div>
   <button className="primary settings-primary" disabled={!info||busy||updating} onClick={()=>void check()}>{t(busy?'Перевіряємо…':'Перевірити оновлення')}</button>
  </section>
  <section className="settings-group" aria-labelledby="update-channel">
   <h2 id="update-channel">{t('Канал оновлень')}</h2>
   <label className="settings-card settings-inset settings-switch">
    <span><strong id="update-preview-name">{t('Тестові версії')}</strong><small id="update-preview-status">{t(preview?'Увімкнено · включно з Preview':'Вимкнено · лише стабільні релізи')}</small></span>
    <input type="checkbox" role="switch" aria-labelledby="update-preview-name" aria-describedby="update-preview-status" disabled={busy||updating} checked={preview} onChange={e=>{const enabled=e.target.checked;try{localStorage.setItem(channelKey,String(enabled));}catch{/* The choice still applies to this screen. */}setPreview(enabled);setResult(null);setError('');setPrepared(null);setInstallError('');}}/>
    <span className="settings-switch-track" aria-hidden="true"/>
   </label>
  </section>
 </section>;
}
