import {useEffect,useRef,useState} from 'react';
import {useAndroidBackFallback} from './android';
import {validateChannels,type ChannelSettings} from './backup-format';
import {allocatePilotOptions,bands,channels,type PilotAllocation} from './channels';
import {AndroidChannelSpectrum} from './ChannelSpectrum';
import {AndroidPreferencePicker} from './AndroidPreferencePicker';
import {t} from './i18n.ts';
import {documents,readDocument} from './storage';
import {channelsKey} from './workspace-store';
import './android-channels.css';

type AndroidSettings = ChannelSettings & {fixed:string[]};
const defaults = (demo:boolean):AndroidSettings => ({
  version:1, enabled:demo?['R','L','X']:['R'], anchor:'R1', pilots:demo?6:4, excluded:[],
  fixed:Array.from({length:demo?6:4},(_,i)=>i===0?'R1':''),
});
const eligible = (settings:ChannelSettings) => channels.filter(channel => settings.enabled.includes(channel.band) && !settings.excluded.includes(channel.id));

export function AndroidChannelCalculator({demo,active}:{demo:boolean;active:boolean}) {
  const [settings,setSettings]=useState(()=>defaults(demo));
  const [results,setResults]=useState<PilotAllocation[]|null>(null);
  const [selected,setSelected]=useState(0),[copyMessage,setCopyMessage]=useState('');
  const [ready,setReady]=useState(demo),[writing,setWriting]=useState(false);
  const [settingsError,setSettingsError]=useState(''),[calculationError,setCalculationError]=useState('');
  const previous=useRef<string|null>(null), lock=useRef(false), resultHeading=useRef<HTMLHeadingElement>(null), runButton=useRef<HTMLButtonElement>(null);
  const returnFocus=useRef(false);
  const {pilots,enabled,excluded,fixed}=settings;
  const available=eligible(settings), result=results?.[selected];
  const fixedCount=fixed.filter(Boolean).length, checked=fixedCount===pilots;
  const min=Math.min(...available.map(channel=>channel.frequency)),max=Math.max(...available.map(channel=>channel.frequency));
  function closeResults() {returnFocus.current=true;setResults(null);}
  useAndroidBackFallback(active,()=>{if(!results)return false;closeResults();return true;});
  useEffect(()=>{
    if(results)resultHeading.current?.focus();
    else if(returnFocus.current){returnFocus.current=false;runButton.current?.focus();}
  },[results]);
  useEffect(()=>{
    if(demo)return;
    let active=true;
    void readDocument(channelsKey,validateChannels).then(raw=>{
      if(!active)return;
      const data=raw?validateChannels(raw):null;
      previous.current=raw;
      if(data)setSettings({...data,fixed:data.fixed??Array.from({length:data.pilots},(_,i)=>i===0?data.anchor:'')});
      setReady(true);
    }).catch(()=>{if(active)setSettingsError(t('Не вдалося прочитати параметри каналів. Дані не перезаписано.'));});
    return()=>{active=false;};
  },[demo]);

  async function update(next:AndroidSettings) {
    if(lock.current||!ready)return;
    lock.current=true;setWriting(true);
    try {
      const valid=eligible(next), anchor=valid.find(channel=>channel.id===next.fixed[0])?.id
        ??valid.find(channel=>channel.id===next.anchor)?.id??valid[0]?.id??'';
      const data={...next,anchor},raw=JSON.stringify(data);
      validateChannels(raw);
      if(!demo)await documents.write(channelsKey,raw,previous.current);
      previous.current=raw;
      setSettings(data);setSettingsError('');setCalculationError('');
    } catch(error) {
      setSettingsError(error instanceof Error?error.message:t('Не вдалося зберегти параметри каналів.'));
    } finally {lock.current=false;setWriting(false);}
  }
  const updateCount=(count:number)=>void update({...settings,pilots:count,fixed:Array.from({length:count},(_,index)=>fixed[index]??'')});
  function calculate() {
    try {
      setResults(allocatePilotOptions(available,fixed.map(id=>channels.find(channel=>channel.id===id)??null)));
      setSelected(0);setCopyMessage('');setCalculationError('');
    } catch(error) {
      setCalculationError(error instanceof Error?error.message:t('Помилка розрахунку'));
    }
  }

  return <section className="android-channel-planner">
    <h1>{t('Розподіл відеоканалів')}</h1>
    {settingsError&&<p className="warning" role="alert">{settingsError}</p>}
    {!result?<div className="android-channel-editor">
      <p className="android-channel-description">{t('Зафіксуйте вже обрані канали. Для решти пілотів підберемо кілька варіантів.')}</p>
      <div className="android-channel-count" role="group" aria-label={t('Кількість пілотів')}>
        <span>{t('Кількість пілотів')}</span>
        <div>
          <button aria-label={t('Прибрати останнього пілота')} disabled={!ready||writing||pilots<=2} onClick={()=>updateCount(pilots-1)}>−</button>
          <strong aria-live="polite">{pilots}</strong>
          <button aria-label={t('Додати пілота')} disabled={!ready||writing||pilots>=8} onClick={()=>updateCount(pilots+1)}>+</button>
        </div>
      </div>
      <div className="android-row-group android-channel-pilots" aria-label={t('Канали пілотів')} role="group">
        {fixed.map((id,index)=>{
          const unavailable=id&&!available.some(channel=>channel.id===id);
          const choices=[
            {value:'',label:t('Підібрати канал')},
            ...(unavailable?[{value:id,label:t('{0} · вимкнено',[id])}]:[]),
            ...available.map(channel=>({value:channel.id,label:channel.id+' · '+channel.frequency+' MHz'})),
          ];
          return <AndroidPreferencePicker key={index} title={t('Пілот ')+(index+1)} value={id}
            choices={choices} disabled={!ready||writing}
            onChange={value=>void update({...settings,fixed:fixed.map((slot,i)=>i===index?value:slot)})}/>;
        })}
      </div>
      <details className="android-channel-options">
        <summary>{t('Діапазони й доступні канали')}</summary>
        <fieldset disabled={!ready||writing}>
          <legend>{t('Доступні діапазони')}</legend>
          <div className="actions">{Object.keys(bands).map(band=><label key={band}><input type="checkbox" checked={enabled.includes(band)} onChange={()=>void update({...settings,enabled:enabled.includes(band)?enabled.filter(item=>item!==band):[...enabled,band]})}/>{band}</label>)}</div>
        </fieldset>
        <details><summary>{t('Доступні канали')}</summary><div className="actions">
          {channels.filter(channel=>enabled.includes(channel.band)).map(channel=><button disabled={!ready||writing} key={channel.id} aria-pressed={!excluded.includes(channel.id)} aria-label={channel.id+' · '+channel.frequency+' MHz'} onClick={()=>void update({...settings,excluded:excluded.includes(channel.id)?excluded.filter(item=>item!==channel.id):[...excluded,channel.id]})}>{channel.id}</button>)}
        </div></details>
        <button disabled={!ready||writing} onClick={()=>void update(defaults(false))}>{t('Скинути параметри')}</button>
      </details>
      {calculationError&&<p className="warning" role="alert">{calculationError}</p>}
      <div className="android-screen-action"><button ref={runButton} className="primary" disabled={!ready||writing} onClick={calculate}>{checked?t('Перевірити канали'):t('Підібрати варіанти')}</button></div>
    </div>:<>
      <div className="android-channel-result-heading">
        <h2 tabIndex={-1} ref={resultHeading}>{checked?t('Усі канали зафіксовано'):t('Варіанти розподілу')}</h2>
        <button onClick={closeResults}>{t('Змінити')}</button>
      </div>
      {!checked&&results&&<div className="android-channel-choices" role="group" aria-label={t('Варіанти розподілу')}>
        {results.map((option,index)=><button key={index} aria-pressed={selected===index} onClick={()=>{setSelected(index);setCopyMessage('');}}>
          <span>{t('Варіант {0}',[index+1])}</span><strong>{option.minGap} MHz</strong>
        </button>)}
      </div>}
      <AndroidChannelSpectrum assigned={result.assigned} fixed={fixed.map(Boolean)} minGap={result.minGap} min={min} max={max}/>
      <div className="android-screen-action"><button className="primary" onClick={async()=>{
        try {
          await navigator.clipboard.writeText(result.assigned.map((channel,index)=>t('Пілот ')+(index+1)+': '+channel.id+' · '+channel.frequency+' MHz').join('\n'));
          setCopyMessage(t('Скопійовано'));
        } catch {setCopyMessage(t('Не вдалося скопіювати.'));}
      }}>{t('Копіювати')}</button></div>
      {copyMessage&&<p role="status">{copyMessage}</p>}
    </>}
  </section>;
}
