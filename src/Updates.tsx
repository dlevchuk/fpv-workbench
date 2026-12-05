import {useEffect,useState} from 'react';
import {Quad} from './Quad';
import {App} from '@capacitor/app';
import {t,locale} from './i18n';

type Release={tag_name:string;prerelease:boolean;draft:boolean;published_at:string;body:string;assets:{name:string;browser_download_url:string}[]};
function version(value:string){
 const match=/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(value);
 return match?{numbers:match.slice(1,4).map(Number),pre:match[4]?.split('.')??[]}:null;
}
export function compareVersions(a:string,b:string){
 const x=version(a),y=version(b);if(!x||!y)throw new Error(t('Невідома версія'));
 for(let i=0;i<3;i++)if(x.numbers[i]!==y.numbers[i])return x.numbers[i]-y.numbers[i];
 if(!x.pre.length||!y.pre.length)return Number(!x.pre.length)-Number(!y.pre.length);
 for(let i=0;i<Math.max(x.pre.length,y.pre.length);i++){
  const left=x.pre[i],right=y.pre[i];if(left===right)continue;
  if(left===undefined)return -1;if(right===undefined)return 1;
  const numericLeft=/^\d+$/.test(left),numericRight=/^\d+$/.test(right);
  if(numericLeft&&numericRight)return Number(left)-Number(right);
  if(numericLeft!==numericRight)return numericLeft?-1:1;
  return left<right?-1:1;
 }
 return 0;
}
export function Updates({about=false}:{about?:boolean}){
 const [info,setInfo]=useState<{version:string;build:string}|null>(null);
 const [preview,setPreview]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [result,setResult]=useState<{release:Release|null;date:number;preview:boolean}|null>(null);
 useEffect(()=>{void App.getInfo().then(setInfo).catch(()=>setError(t('Не вдалося прочитати версію.')));},[]);
 async function check(){
  if(!info||busy)return;setBusy(true);setError('');
  try{
   const response=await fetch('https://api.github.com/repos/dlevchuk/fpv-workbench/releases?per_page=100',{headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(15000)});
   if(!response.ok){
    const reset=response.headers.get('x-ratelimit-reset');
    throw new Error(response.status===403||response.status===429?t('Ліміт запитів GitHub. Спробуйте пізніше.')+(reset?' '+new Date(Number(reset)*1000).toLocaleString(locale):''):t('Сервіс оновлень недоступний.'));
   }
   const raw:unknown=await response.json();if(!Array.isArray(raw))throw new Error(t('Некоректна відповідь сервісу.'));
   const releases=(raw as Release[]).filter(r=>typeof r.tag_name==='string'&&version(r.tag_name)&&!r.draft&&(preview||!r.prerelease)&&Array.isArray(r.assets));
   releases.sort((a,b)=>compareVersions(b.tag_name,a.tag_name));
   setResult({release:releases[0]??null,date:Date.now(),preview});
  }catch(e){setError(e instanceof Error?e.message:t('Сервіс оновлень недоступний.'));}
  finally{setBusy(false);}
 }
 if(about)return <section className="workspace-page"><h1>{t('Про застосунок')}</h1><div className="graphite-about"><Quad/><strong>FPV Workbench</strong></div><p>{info?.version} {info?.build}</p>{error&&<p role="alert">{error}</p>}<a href="https://github.com/dlevchuk/fpv-workbench" target="_blank" rel="noreferrer">{t('Репозиторій GitHub')}</a></section>;
 const release=result?.release;
 const newer=release&&info&&compareVersions(release.tag_name,info.version)>0;
 const apk=release?.assets.find(asset=>asset.name.endsWith('.apk')&&asset.browser_download_url.startsWith('https://github.com/dlevchuk/fpv-workbench/releases/download/'));
 return <section className="workspace-page"><h1>{t('Оновлення')}</h1>
  <p>{t('Встановлена версія')} · {info?.version??'—'} ({info?.build??'—'})</p>
  <label>{t('Канал оновлень')}<select disabled={busy} value={preview?'preview':'stable'} onChange={e=>setPreview(e.target.value==='preview')}><option value="stable">{t('Стабільний')}</option><option value="preview">Preview</option></select></label>
  {error&&<p className="warning" role="alert">{error}</p>}
  {result&&<div><p>{t('Остання перевірка')} · {new Date(result.date).toLocaleString(locale)} · {result.preview?'Preview':t('Стабільний')}</p>
   <p>{!release?t('У цьому каналі ще немає релізів.'):newer?release.tag_name:t('Встановлено актуальну версію.')}</p>
   {newer&&<><p>{release.published_at&&new Date(release.published_at).toLocaleDateString(locale)}</p><p className="preserve-lines">{release.body}</p>{apk&&<a href={apk.browser_download_url} target="_blank" rel="noreferrer">{t('Завантажити APK')}</a>}</>}
  </div>}
  <div className="android-screen-action"><button className="primary" disabled={!info||busy} onClick={()=>void check()}>{t(busy?'Перевіряємо…':'Перевірити оновлення')}</button></div>
 </section>;
}
