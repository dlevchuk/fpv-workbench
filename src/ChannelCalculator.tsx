import {isAndroid,useAndroidBackFallback} from './android';
import {documents,readDocument} from './storage';
import {channelsKey} from './workspace-store';
import {validateChannels} from './backup-format';
import {t} from './i18n.ts';
import {useEffect,useRef,useState} from 'react';
import { allocateChannels, bands, channels } from './channels';
import { ChannelSpectrum } from './ChannelSpectrum';

export function ChannelCalculator({ demo = false,active=true }: { demo?: boolean;active?:boolean }){
  const [showResult,setShowResult]=useState(false),[copyMessage,setCopyMessage]=useState('');
  useAndroidBackFallback(isAndroid&&active,()=>{if(!showResult)return false;setShowResult(false);return true;});
  const [enabled,setEnabled]=useState(demo ? ['R','L','X'] : ['R']);
  const [anchor,setAnchor]=useState('R1');
  const [pilots,setPilots]=useState(demo ? 6 : 4);
  const [excluded,setExcluded]=useState<string[]>([]);
  const available=channels.filter(c=>enabled.includes(c.band)&&!excluded.includes(c.id));
  let result:ReturnType<typeof allocateChannels>|null=null, error='';
  try{result=allocateChannels(available,anchor,pilots);}catch(e){error=e instanceof Error?e.message:t("Помилка розрахунку");}
  const [ready,setReady]=useState(demo),[settingsError,setSettingsError]=useState(''),[writing,setWriting]=useState(false);const previous=useRef<string|null>(null),lock=useRef(false);
  useEffect(()=>{if(demo)return;let active=true;void readDocument(channelsKey,validateChannels).then(raw=>{if(!active)return;const data=raw?validateChannels(raw):null;previous.current=raw;if(data){setEnabled(data.enabled);setAnchor(data.anchor);setPilots(data.pilots);setExcluded(data.excluded);}setReady(true);}).catch(()=>{if(active)setSettingsError(t('Не вдалося прочитати параметри каналів. Дані не перезаписано.'));});return()=>{active=false;};},[demo]);
  async function update(next:{enabled:string[];anchor:string;pilots:number;excluded:string[]}){
    if(lock.current||!ready)return;lock.current=true;setWriting(true);try{const raw=JSON.stringify({version:1,...next});validateChannels(raw);if(!demo)await documents.write(channelsKey,raw,previous.current);previous.current=raw;setEnabled(next.enabled);setAnchor(next.anchor);setPilots(next.pilots);setExcluded(next.excluded);setSettingsError('');}catch(e){setSettingsError(e instanceof Error?e.message:t('Не вдалося зберегти параметри каналів.'));}finally{lock.current=false;setWriting(false);}
  }
  function toggleBand(band:string){const next=enabled.includes(band)?enabled.filter(b=>b!==band):[...enabled,band];void update({enabled:next,pilots,excluded,anchor:channels.some(c=>c.id===anchor&&next.includes(c.band)&&!excluded.includes(c.id))?anchor:channels.find(c=>next.includes(c.band)&&!excluded.includes(c.id))?.id??''});}
  function toggleChannel(id:string){const next=excluded.includes(id)?excluded.filter(c=>c!==id):[...excluded,id];void update({enabled,pilots,excluded:next,anchor:next.includes(anchor)?channels.find(c=>enabled.includes(c.band)&&!next.includes(c.id))?.id??'':anchor});}
  const spectrumMin=Math.min(...channels.filter(c=>enabled.includes(c.band)).map(c=>c.frequency));
  const spectrumMax=Math.max(...channels.filter(c=>enabled.includes(c.band)).map(c=>c.frequency));
  if(isAndroid)return <section>
   <h1>{t('Розподіл відеоканалів')}</h1>
   {settingsError&&<p className="warning" role="alert">{settingsError}</p>}
   {!showResult?<>
    <label>{t('Кількість пілотів')}</label>
    <div className="actions"><button disabled={!ready||writing||pilots<=2} onClick={()=>void update({enabled,anchor,excluded,pilots:pilots-1})}>−</button><strong>{pilots}</strong><button disabled={!ready||writing||pilots>=8} onClick={()=>void update({enabled,anchor,excluded,pilots:pilots+1})}>+</button></div>
    <details><summary>{t('Додаткові параметри')}</summary>
     <label>{t('Канал першого пілота')}<select value={anchor} disabled={!ready||writing} onChange={event=>void update({enabled,pilots,excluded,anchor:event.target.value})}>{!available.length&&<option value="">—</option>}{available.map(c=><option key={c.id} value={c.id}>{c.id} · {c.frequency} MHz</option>)}</select></label>
     <fieldset disabled={!ready||writing}><legend>{t('Доступні діапазони')}</legend>{Object.keys(bands).map(band=><label key={band}><input type="checkbox" checked={enabled.includes(band)} onChange={()=>toggleBand(band)}/>{band}</label>)}</fieldset>
     <details><summary>{t('Доступні канали')}</summary><div className="actions">{channels.filter(c=>enabled.includes(c.band)).map(c=><button disabled={!ready||writing} key={c.id} aria-pressed={!excluded.includes(c.id)} onClick={()=>toggleChannel(c.id)}>{c.id}</button>)}</div></details>
     <button disabled={!ready||writing} onClick={()=>void update({enabled:['R'],anchor:'R1',pilots:4,excluded:[]})}>{t('Скинути параметри')}</button>
    </details>
    {error&&<p className="warning" role="alert">{error}</p>}
    <div className="android-screen-action"><button className="primary" disabled={!ready||writing||!result} onClick={()=>{setCopyMessage('');setShowResult(true);}}>{t('Розподілити')}</button></div>
   </>:result&&<>
    <button onClick={()=>setShowResult(false)}>{t('Змінити')} · {pilots}</button>
    <div className="android-row-group">{result.assigned.map((channel,i)=><div className="android-channel-row" key={channel.id}><span>{t('Пілот ')}{i+1}</span><strong>{channel.id}</strong><span>{channel.frequency} MHz</span></div>)}</div>
    <p>{t('Мін. відстань')} · {result.minGap} MHz</p>
    <ChannelSpectrum assigned={result.assigned} minGap={result.minGap} min={spectrumMin} max={spectrumMax}/>
    <div className="android-screen-action"><button className="primary" onClick={async()=>{try{await navigator.clipboard.writeText(result.assigned.map((c,i)=>t('Пілот ')+(i+1)+': '+c.id+' · '+c.frequency+' MHz').join('\n'));setCopyMessage(t('Скопійовано'));}catch{setCopyMessage(t('Не вдалося скопіювати.'));}}}>{t('Копіювати')}</button></div>
    {copyMessage&&<p role="status">{copyMessage}</p>}
   </>}
  </section>;
  return <><div className="page-heading"><div><span className="eyebrow">ANALOG VTX · 4.99–5.945 GHz</span><h1>{t("Калькулятор розподілу каналів")}</h1><p>{t("Фіксуйте канал першого пілота. Решту підберемо з максимальною відстанню між частотами.")}</p></div><span className="status ready">{t("Працює локально")}</span></div>
    {settingsError&&<p role="alert" className="warning">{settingsError}</p>}<button disabled={!ready||writing} onClick={()=>void update({enabled:['R'],anchor:'R1',pilots:4,excluded:[]})}>{t('Скинути параметри')}</button><div className="channel-layout"><section className="surface"><span className="eyebrow">{t("ПАРАМЕТРИ ГРУПИ")}</span><label>{t("Кількість пілотів")}<select aria-label={t("Кількість пілотів")} value={pilots} disabled={!ready||writing} onChange={e=>void update({enabled,anchor,excluded,pilots:Number(e.target.value)})}>{Array.from({length:7},(_,i)=><option key={i+2} value={i+2}>{i+2} {t("пілотів")}</option>)}</select></label><label>{t("Канал першого пілота")}<select aria-label={t("Канал першого пілота")} value={anchor} disabled={!ready||writing} onChange={e=>void update({enabled,pilots,excluded,anchor:e.target.value})}>{!available.length&&<option value="">{t("Немає доступних каналів")}</option>}{available.map(c=><option key={c.id} value={c.id}>{c.id} · {c.frequency} MHz</option>)}</select></label><fieldset disabled={!ready||writing} className="band-picker"><legend>{t("Доступні діапазони")}</legend>{Object.keys(bands).map(b=><label key={b}><input type="checkbox" checked={enabled.includes(b)} onChange={()=>toggleBand(b)}/>{b==='R'?'R · Raceband':b==='L'?'L · Lowband':b==='X'?'X · 4.99–5.2 GHz':`Band ${b}`}</label>)}</fieldset><p className="caption">{t("Увімкніть тільки діапазони, які підтримують VTX і окуляри всіх пілотів. Окремі канали можна вимкнути нижче.")}</p></section>
    <section className="surface" aria-live="polite"><div className="heading"><span className="eyebrow">{t("РОЗПОДІЛ КАНАЛІВ")}</span>{result&&<span className="spacing-result">{t("Мін. відстань")} <strong>{result.minGap} MHz</strong></span>}</div>{error?<p role="alert" className="warning">{error}</p>:result&&<><div className="channel-table-wrap"><table className="channel-table"><thead><tr><th>{t("Пілот")}</th><th>{t("Канал")}</th><th>{t("Частота")}</th><th>{t("До пілота 1")}</th></tr></thead><tbody>{result.assigned.map((c,i)=><tr key={c.id}><td><span className="pilot-index">{i+1}</span>{i===0?t("Зафіксований"):t("Пілот ")+(i+1)}</td><td><strong>{c.id}</strong></td><td>{c.frequency} MHz</td><td>{i===0?'—':Math.abs(c.frequency-result!.assigned[0].frequency)+' MHz'}</td></tr>)}</tbody></table></div><p className="caption">{t("Оптимізуємо найменшу відстань серед усіх пар пілотів. Канал першого пілота незмінний.")}</p><ChannelSpectrum assigned={result.assigned} minGap={result.minGap} min={spectrumMin} max={spectrumMax}/></>}</section></div>
    <section className="surface channel-options"><div className="heading"><h2>{t("Доступні канали")}</h2><span className="caption">{t("Натисніть, щоб виключити або повернути канал")}</span></div>{Object.entries(bands).filter(([b])=>enabled.includes(b)).map(([band])=><div className="channel-band" key={band}><strong>{band}</strong><div>{channels.filter(c=>c.band===band).map(c=><button key={c.id} aria-pressed={!excluded.includes(c.id)} aria-label={`${c.id}, ${c.frequency} MHz, ${excluded.includes(c.id)?t("виключений"):t("доступний")}`} className={excluded.includes(c.id)?'channel-disabled':result?.assigned.some(a=>a.id===c.id)?'channel-assigned':''} disabled={!ready||writing} onClick={()=>toggleChannel(c.id)}><strong>{c.id}</strong><small>{c.frequency}</small></button>)}</div></div>)}{!enabled.length&&<p>{t("Увімкніть хоча б один діапазон.")}</p>}</section>
    <p className="caption">{t("Розрахунок враховує відстань між центральними частотами аналогових каналів. Смуга сигналу, потужність та інтермодуляція не моделюються; результат не гарантує відсутності завад. Канали з однаковою частотою не призначаються різним пілотам.")}</p><p className="caption">{t("Таблиця частот:")} <a href="https://betaflight.com/docs/wiki/guides/archive/Betaflight-4.0-CLI-commands" target="_blank" rel="noreferrer">Betaflight CLI reference</a>; L/X — <a href="https://flymod.net/download/skyzone_tx2501_cnc_58g_25w_l_x_band_vtx_manual" target="_blank" rel="noreferrer">SKYZONE TX2501 manual</a>{t(". Вибирайте частоти, дозволені для вашого обладнання й місця польотів.")}</p>
  </>;
}
