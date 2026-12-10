import {useEffect,useState} from 'react';
import {Quad} from './Quad';
import {Icon} from './Icon';
import {App} from '@capacitor/app';
import {t,locale} from './i18n';

type Release={tag_name:string;prerelease:boolean;draft:boolean;published_at:string;body:string;assets:{name:string;browser_download_url:string}[]};
import {compareVersions} from './versions';
export function Updates({about=false}:{about?:boolean}){
 const [info,setInfo]=useState<{version:string;build:string}|null>(null);
 const [preview,setPreview]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [result,setResult]=useState<{release:Release|null;date:number;preview:boolean}|null>(null);
 useEffect(()=>{void App.getInfo().then(setInfo).catch(()=>setError(t('Не вдалося прочитати версію.')));},[]);
 async function check(){
  if(!info||busy)return;setBusy(true);setError('');setResult(null);
  try{
   const response=await fetch('https://api.github.com/repos/dlevchuk/fpv-workbench/releases?per_page=100',{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(15000)});
   if(!response.ok){
    const reset=response.headers.get('x-ratelimit-reset');
    throw new Error(response.status===403||response.status===429?t('Ліміт запитів GitHub. Спробуйте пізніше.')+(reset?' '+new Date(Number(reset)*1000).toLocaleString(locale):''):t('Сервіс оновлень недоступний.'));
   }
   const raw:unknown=await response.json();if(!Array.isArray(raw))throw new Error(t('Некоректна відповідь сервісу.'));
   const releases=(raw as Release[]).filter(r=>typeof r?.tag_name==='string'&&/^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(r.tag_name)&&!r.draft&&(preview||!r.prerelease)&&Array.isArray(r.assets));
   releases.sort((a,b)=>compareVersions(b.tag_name,a.tag_name));
   setResult({release:releases[0]??null,date:Date.now(),preview});
  }catch(e){setError(e instanceof Error?e.message:t('Сервіс оновлень недоступний.'));}
  finally{setBusy(false);}
 }
 const version=info?[info.version,info.build&&`(${info.build})`].filter(Boolean).join(' '):'—';
 if(about)return <section className="workspace-page settings-page" aria-label={t('Про застосунок')}>
  <div className="settings-card settings-inset settings-about"><Quad/><div><strong>Quadlog</strong><p className="settings-caption">{t("FPV журнал")}</p><p className="settings-caption">{version}</p></div></div>
  {error&&<p role="alert">{error}</p>}
  <a className="settings-link" href="https://github.com/dlevchuk/fpv-workbench" target="_blank" rel="noreferrer"><Icon name="external"/>{t('Репозиторій GitHub')}</a>
 </section>;
 const release=result?.release;
 const newer=release&&info&&compareVersions(release.tag_name,info.version)>0;
 const apk=release?.assets.find(asset=>typeof asset?.name==='string'&&asset.name.endsWith('.apk')&&typeof asset.browser_download_url==='string'&&asset.browser_download_url.startsWith('https://github.com/dlevchuk/fpv-workbench/releases/download/'));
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
      {newer&&<>{release.published_at&&<p className="settings-caption">{new Date(release.published_at).toLocaleDateString(locale)}</p>}{release.body&&<p className="preserve-lines">{release.body}</p>}{apk&&<a className="settings-link" href={apk.browser_download_url} target="_blank" rel="noreferrer"><Icon name="download"/>{t('Завантажити APK')}</a>}</>}
     </>:<><strong>{t(busy?'Перевіряємо…':'Ще не перевіряли')}</strong><p className="settings-caption">{t('Перевірка запускається вручну.')}</p></>}
   </div>
   <button className="primary settings-primary" disabled={!info||busy} onClick={()=>void check()}>{t(busy?'Перевіряємо…':'Перевірити оновлення')}</button>
  </section>
  <section className="settings-group" aria-labelledby="update-channel">
   <h2 id="update-channel">{t('Канал оновлень')}</h2>
   <label className="settings-card settings-inset settings-switch">
    <span><strong id="update-preview-name">{t('Тестові версії')}</strong><small id="update-preview-status">{t(preview?'Увімкнено · включно з Preview':'Вимкнено · лише стабільні релізи')}</small></span>
    <input type="checkbox" role="switch" aria-labelledby="update-preview-name" aria-describedby="update-preview-status" disabled={busy} checked={preview} onChange={e=>{setPreview(e.target.checked);setResult(null);setError('');}}/>
    <span className="settings-switch-track" aria-hidden="true"/>
   </label>
  </section>
 </section>;
}
