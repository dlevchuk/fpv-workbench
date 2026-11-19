import { useState } from 'react';
import { allocateChannels, bands, channels } from './channels';

export function ChannelCalculator(){
  const [enabled,setEnabled]=useState(['R']);
  const [anchor,setAnchor]=useState('R1');
  const [pilots,setPilots]=useState(4);
  const [excluded,setExcluded]=useState<string[]>([]);
  const available=channels.filter(c=>enabled.includes(c.band)&&!excluded.includes(c.id));
  let result:ReturnType<typeof allocateChannels>|null=null, error='';
  try{result=allocateChannels(available,anchor,pilots);}catch(e){error=e instanceof Error?e.message:'Помилка розрахунку';}
  function toggleBand(band:string){
    const next=enabled.includes(band)?enabled.filter(b=>b!==band):[...enabled,band];setEnabled(next);
    if(!channels.some(c=>c.id===anchor&&next.includes(c.band)&&!excluded.includes(c.id)))setAnchor(channels.find(c=>next.includes(c.band)&&!excluded.includes(c.id))?.id??'');
  }
  function toggleChannel(id:string){
    const next=excluded.includes(id)?excluded.filter(c=>c!==id):[...excluded,id];setExcluded(next);
    if(next.includes(anchor))setAnchor(channels.find(c=>enabled.includes(c.band)&&!next.includes(c.id))?.id??'');
  }
  const sorted=result?[...result.assigned].sort((a,b)=>a.frequency-b.frequency):[];
  const spectrumMin=Math.min(...channels.filter(c=>enabled.includes(c.band)).map(c=>c.frequency));
  const spectrumMax=Math.max(...channels.filter(c=>enabled.includes(c.band)).map(c=>c.frequency));
  return <><div className="page-heading"><div><span className="eyebrow">ANALOG VTX · 4.99–5.945 GHz</span><h1>Калькулятор розподілу каналів</h1><p>Фіксуйте канал першого пілота. Решту підберемо з максимальною відстанню між частотами.</p></div><span className="status ready">Працює локально</span></div>
    <div className="channel-layout"><section className="surface"><span className="eyebrow">ПАРАМЕТРИ ГРУПИ</span><label>Кількість пілотів<select value={pilots} onChange={e=>setPilots(Number(e.target.value))}>{Array.from({length:7},(_,i)=><option key={i+2} value={i+2}>{i+2} пілотів</option>)}</select></label><label>Канал першого пілота<select value={anchor} onChange={e=>setAnchor(e.target.value)}>{!available.length&&<option value="">Немає доступних каналів</option>}{available.map(c=><option key={c.id} value={c.id}>{c.id} · {c.frequency} MHz</option>)}</select></label><fieldset className="band-picker"><legend>Доступні діапазони</legend>{Object.keys(bands).map(b=><label key={b}><input type="checkbox" checked={enabled.includes(b)} onChange={()=>toggleBand(b)}/>{b==='R'?'R · Raceband':b==='L'?'L · Lowband':b==='X'?'X · 4.99–5.2 GHz':`Band ${b}`}</label>)}</fieldset><p className="caption">Увімкніть тільки діапазони, які підтримують VTX і окуляри всіх пілотів. Окремі канали можна вимкнути нижче.</p></section>
    <section className="surface" aria-live="polite"><div className="heading"><span className="eyebrow">РОЗПОДІЛ КАНАЛІВ</span>{result&&<span className="spacing-result">Мін. відстань <strong>{result.minGap} MHz</strong></span>}</div>{error?<p role="alert" className="warning">{error}</p>:result&&<><div className="channel-table-wrap"><table className="channel-table"><thead><tr><th>Пілот</th><th>Канал</th><th>Частота</th><th>До пілота 1</th></tr></thead><tbody>{result.assigned.map((c,i)=><tr key={c.id}><td><span className="pilot-index">{i+1}</span>{i===0?'Зафіксований':'Пілот '+(i+1)}</td><td><strong>{c.id}</strong></td><td>{c.frequency} MHz</td><td>{i===0?'—':Math.abs(c.frequency-result!.assigned[0].frequency)+' MHz'}</td></tr>)}</tbody></table></div><p className="caption">Оптимізуємо найменшу відстань серед усіх пар пілотів. Канал першого пілота незмінний.</p><div className="spectrum"><div className="axis"><span>{spectrumMin} MHz</span><span>Частотний розподіл</span><span>{spectrumMax} MHz</span></div>{sorted.map(c=><div className="spectrum-lane" key={c.id}><div className="spectrum-position" style={{left:`${(c.frequency-spectrumMin)/(spectrumMax-spectrumMin||1)*100}%`}}/><span>{c.id} · {c.frequency} MHz</span></div>)}</div><details><summary>Відстані між сусідніми частотами</summary>{sorted.slice(1).map((c,i)=><div className="result-line" key={c.id}><span>{sorted[i].id} ↔ {c.id}</span><strong>{c.frequency-sorted[i].frequency} MHz</strong></div>)}</details></>}</section></div>
    <section className="surface channel-options"><div className="heading"><h2>Доступні канали</h2><span className="caption">Натисніть, щоб виключити або повернути канал</span></div>{Object.entries(bands).filter(([b])=>enabled.includes(b)).map(([band])=><div className="channel-band" key={band}><strong>{band}</strong><div>{channels.filter(c=>c.band===band).map(c=><button key={c.id} aria-pressed={!excluded.includes(c.id)} aria-label={`${c.id}, ${c.frequency} MHz, ${excluded.includes(c.id)?'виключений':'доступний'}`} className={excluded.includes(c.id)?'channel-disabled':result?.assigned.some(a=>a.id===c.id)?'channel-assigned':''} onClick={()=>toggleChannel(c.id)}><strong>{c.id}</strong><small>{c.frequency}</small></button>)}</div></div>)}{!enabled.length&&<p>Увімкніть хоча б один діапазон.</p>}</section>
    <p className="caption">Розрахунок враховує відстань між центральними частотами аналогових каналів. Смуга сигналу, потужність та інтермодуляція не моделюються; результат не гарантує відсутності завад. Канали з однаковою частотою не призначаються різним пілотам.</p><p className="caption">Таблиця частот: <a href="https://betaflight.com/docs/wiki/guides/archive/Betaflight-4.0-CLI-commands" target="_blank" rel="noreferrer">Betaflight CLI reference</a>; L/X — <a href="https://flymod.net/download/skyzone_tx2501_cnc_58g_25w_l_x_band_vtx_manual" target="_blank" rel="noreferrer">SKYZONE TX2501 manual</a>. Вибирайте частоти, дозволені для вашого обладнання й місця польотів.</p>
  </>;
}
