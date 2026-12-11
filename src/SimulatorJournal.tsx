import {CompactNoteField} from './CompactNoteField';
import {useState, type FormEvent} from 'react';
import {AndroidPreferencePicker} from './AndroidPreferencePicker';
import {confirmAction} from './AndroidDialogs';
import {useAndroidBackGuard} from './android';
import {EditorForm} from './EditorForm';
import {Icon} from './Icon';
import {JournalMonthSummary} from './JournalMonthSummary';
import {locale,t} from './i18n.ts';
import {formatFlightDuration,type Drone} from './inventory-store';
import {decodePriorSimulatorSeconds,decodePriorSimulatorTimes,maxPriorSimulatorHours,orderSimulatorSessions,saveSimulatorSession,selectJournalPeriod,type PriorSimulatorTime,type SimulatorSession} from './simulator-sessions.ts';
import './simulator-journal.css';

const defaultSimulator='Liftoff';
const simulators=['Liftoff','VelociDrone','Uncrashed','TRYP FPV','DRL Simulator'] as const;
type SimulatorChoice = typeof simulators[number] | 'other' | 'unassigned';
type Period = '7' | '30' | 'all';
type Draft = {priorHours?:string; priorSource?:number|'legacy';id?:string; choice:SimulatorChoice; simulator:string; date:string; minutes:string; seconds:string; notes:string};

function today() {
  const now = new Date();
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}
function formatDay(day:string) {
  return new Date(day+'T12:00:00').toLocaleDateString(locale,{day:'numeric',month:'long',year:'numeric'});
}
function durationFields(seconds:number){
  return {minutes:String(Math.floor(seconds/60)),seconds:String(seconds%60)};
}
function Gamepad(){
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 7h10c2.8 0 4 5.7 4 8.1 0 2.6-1.6 3.1-3.3 1.5L15 14H9l-2.7 2.6C4.5 18.2 3 17.7 3 15.1 3 12.7 4.2 7 7 7Z"/>
    <path d="M7.5 9v4m-2-2h4m6.8-1h.1m1.7 2h.1"/>
  </svg>;
}

type Props = {
  active:boolean; blocked:boolean; initialCreate?:boolean; sessions:SimulatorSession[]; legacyPriorSeconds?:number; priorTimes:PriorSimulatorTime[]; drones:Drone[];
  onChange:(sessions:SimulatorSession[])=>Promise<boolean>; onPriorChange:(times:PriorSimulatorTime[],legacySeconds?:number)=>Promise<boolean>; onBack:()=>void; onOpenDrone:(id:string)=>void;
};
function newDraft(sessions:SimulatorSession[]):Draft{
  const simulator=sessions.at(-1)?.simulator??defaultSimulator;
  return {choice:simulators.find(item=>item===simulator)??'other',simulator,date:today(),minutes:'',seconds:'0',notes:''};
}
export function SimulatorJournal({active,blocked,initialCreate=false,sessions,legacyPriorSeconds,priorTimes,drones,onChange,onPriorChange,onBack,onOpenDrone}:Props){
  const [tab,setTab]=useState<'real'|'simulator'>(initialCreate?'simulator':'real');
  const priorSeconds=priorTimes.reduce((sum,item)=>sum+item.durationSeconds,legacyPriorSeconds??0);
  const [period,setPeriod]=useState<Period>(priorSeconds&&!sessions.length?'all':'7');
  const [draft,setDraft]=useState<Draft|null>(()=>initialCreate&&!blocked?newDraft(sessions):null);
  const [baseline,setBaseline]=useState<Draft|null>(draft);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const ordered=orderSimulatorSessions(sessions);
  const days=period==='all'?null:period==='7'?7:30;
  const journalDay=today(),allRealFlights=drones.flatMap(drone=>drone.flights.map(flight=>({ ...flight, droneId:drone.id, droneName:drone.name })));
  const visibleSessions=selectJournalPeriod(ordered,journalDay,days);
  const realFlights=selectJournalPeriod(allRealFlights,journalDay,days)
    .sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
  const shown=tab==='simulator'?visibleSessions:realFlights;
  const prior=draft?.priorHours!==undefined;
  const formTitle=t(prior?'Минулий наліт':draft?.id?'Редагувати тренування':'Нове тренування');
  const total=shown.reduce((sum,item)=>sum+item.durationSeconds,0)+(tab==='simulator'&&period==='all'?priorSeconds:0);
  const options=[...simulators.map(name=>({value:name,label:name})),{value:'other' as const,label:t('Інший симулятор')},
    ...(draft?.priorSource==='legacy'?[{value:'unassigned' as const,label:t('Без симулятора')}]:[])];
  const setField=<K extends keyof Draft>(key:K,value:Draft[K])=>setDraft(current=>current?{...current,[key]:value}:current);

  function showForm(existing?:SimulatorSession){
    const next:Draft = existing
      ? {id:existing.id,choice:simulators.find(item=>item===existing.simulator)??'other',simulator:existing.simulator,date:existing.date,...durationFields(existing.durationSeconds),notes:existing.notes}
      : newDraft(sessions);
    setDraft(next);setBaseline(next);setMessage('');setError('');
  }
  function showPriorTime(priorSource?:number|'legacy'){
    const item=typeof priorSource==='number'?priorTimes[priorSource]:undefined;
    const seconds=item?.durationSeconds??(priorSource==='legacy'?legacyPriorSeconds??0:0);
    const simulator=item?.simulator??defaultSimulator;
    const choice:SimulatorChoice=priorSource==='legacy'?'unassigned':simulators.find(name=>name===simulator)??'other';
    const next={...newDraft(sessions),priorSource,choice,simulator,priorHours:String(Math.floor(seconds/3600)),minutes:String(Math.floor(seconds/60)%60)};
    setDraft(next);setBaseline(next);setMessage('');setError('');
  }
  async function closeForm(){
    if(busy)return false;
    if(draft && JSON.stringify(draft)!==JSON.stringify(baseline) &&
      !await confirmAction({title:t('Відхилити зміни?'),message:t(prior?'Відхилити незбережений минулий наліт?':'Скасувати незбережені зміни тренування?'),confirmLabel:t('Відхилити зміни'),destructive:true}))return false;
    setDraft(null);setError('');return true;
  }
  useAndroidBackGuard(active&&Boolean(draft),()=>closeForm(),()=>closeForm());
  function bump(by:number){
    setDraft(current=>current?{...current,...durationFields(Math.min(86400,(Number(current.minutes)||0)*60+(Number(current.seconds)||0)+by*60))}:current);
  }
  function repeat(){
    if(ordered[0])setDraft(current=>current?{...current,...durationFields(ordered[0].durationSeconds)}:current);
  }
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!draft||busy||blocked)return;
    setBusy(true);setError('');
    try{
      if(draft.priorHours!==undefined){
        const hours=Number(draft.priorHours),minutes=Number(draft.minutes);
        if(!draft.priorHours||!draft.minutes||!Number.isSafeInteger(hours)||hours<0||
           !Number.isSafeInteger(minutes)||minutes<0||minutes>59)throw new Error(t('Вкажіть минулий наліт у годинах і хвилинах.'));
        const duration=decodePriorSimulatorSeconds(hours*3600+minutes*60);
        const assigned={simulator:draft.simulator,durationSeconds:duration};
        const source=draft.priorSource;
        const next=draft.choice==='unassigned'?priorTimes:decodePriorSimulatorTimes(typeof source==='number'
          ?priorTimes.map((item,index)=>index===source?assigned:item):[...priorTimes,assigned]);
        const legacy=draft.choice==='unassigned'?duration:source==='legacy'?undefined:legacyPriorSeconds;
        if(!await onPriorChange(next,legacy))throw new Error(t('Не вдалося зберегти минулий наліт.'));
        setPeriod('all');setDraft(null);setMessage(t('Минулий наліт збережено.'));
        return;
      }
      const min=Number(draft.minutes),sec=Number(draft.seconds);
      if(!draft.minutes||!draft.seconds||!Number.isSafeInteger(min)||min<0||!Number.isSafeInteger(sec)||sec<0||sec>59)throw new Error(t('Вкажіть цілі хвилини та секунди від 0 до 59.'));
      const next=saveSimulatorSession(sessions,{simulator:draft.simulator,date:draft.date,notes:draft.notes,durationSeconds:min*60+sec},draft.id);
      if(!await onChange(next))throw new Error(t('Не вдалося зберегти тренування.'));
      if(!selectJournalPeriod([{date:draft.date}],today(),days).length)setPeriod('all');
      setDraft(null);setMessage(t('Тренування збережено.'));
    }catch(e){setError(e instanceof Error?e.message:t(prior?'Не вдалося зберегти минулий наліт.':'Не вдалося зберегти тренування.'));}
    finally{setBusy(false);}
  }
  async function remove(){
    if(!draft?.id||busy||blocked)return;
    if(!await confirmAction({title:t('Видалити тренування'),message:t('Запис тренування буде видалено з журналу.'),confirmLabel:t('Видалити тренування'),destructive:true}))return;
    setBusy(true);setError('');
    try{
      if(!await onChange(sessions.filter(session=>session.id!==draft.id)))throw new Error(t('Не вдалося видалити тренування.'));
      setDraft(null);setMessage(t('Тренування видалено.'));
    }catch(e){setError(e instanceof Error?e.message:t('Не вдалося видалити тренування.'));}
    finally{setBusy(false);}
  }

  return <section className="workspace-page android-stage-page simulator-journal">
    <header className="android-screen-heading">
      <button type="button" className="android-icon-action" aria-label={t('Назад')} onClick={onBack}><Icon name="back"/></button>
      <h1>{t('Льотний журнал')}</h1>
    </header>
    <nav className="simulator-journal-tabs" aria-label={t('Розділи льотного журналу')}>
      <button type="button" aria-current={tab==='real'?'page':undefined} onClick={()=>{setTab('real');setMessage('');}}>{t('Реальні польоти')}</button>
      <button type="button" aria-current={tab==='simulator'?'page':undefined} onClick={()=>{setTab('simulator');setMessage('');}}>{t('Симулятор')}</button>
    </nav>
    <div className="android-flight-summary">
      <small>{t(tab==='simulator'?'Час у симуляторі':'Наліт')}</small>
      <strong>{formatFlightDuration(total)}</strong>
      <small>{t('Записи за період: {0}',[shown.length])}</small>
    </div>
    <JournalMonthSummary today={journalDay} records={tab==='simulator'?sessions:allRealFlights}/>
    {tab==='simulator'&&<>
      {priorSeconds>0&&<div className="surface simulator-prior-time">
        <p className="caption simulator-prior-time-caption">{t('Враховується лише за весь час.')}</p>
        {priorTimes.map((item,index)=><button key={item.simulator} type="button" className="android-list-link" disabled={blocked} onClick={()=>showPriorTime(index)}>
          <span><strong>{item.simulator}</strong><small>{t('Минулий наліт')}</small></span>
          <strong className="simulator-duration">{formatFlightDuration(item.durationSeconds)}</strong>
        </button>)}
        {legacyPriorSeconds!==undefined&&<button type="button" className="android-list-link" disabled={blocked} onClick={()=>showPriorTime('legacy')}>
          <span><strong>{t('Без симулятора')}</strong><small>{t('Минулий наліт')}</small></span>
          <strong className="simulator-duration">{formatFlightDuration(legacyPriorSeconds)}</strong>
        </button>}
      </div>}
      <div className="android-screen-action">
        <button type="button" className={!sessions.length&&!priorSeconds?'primary':undefined} disabled={blocked} onClick={()=>showPriorTime()}>{t('Внести минулий наліт')}</button>
      </div>
    </>}
    <div className="simulator-journal-period">
      <h2>{t('Останні записи')}</h2>
      <AndroidPreferencePicker<Period> title={t('Період')} value={period} onChange={setPeriod} choices={[{value:'7',label:t('7 днів')},{value:'30',label:t('30 днів')},{value:'all',label:t('Усі')}]}/>
    </div>
    {tab==='simulator'?<>
      {visibleSessions.length>0?<ul className="android-row-group simulator-journal-rows">{visibleSessions.map(session=><li key={session.id}>
        <button type="button" className="android-list-link" onClick={()=>showForm(session)}>
          <span className="simulator-mark"><Gamepad/></span>
          <span><strong>{session.simulator}</strong><small>{formatDay(session.date)}{session.notes?' · '+session.notes:''}</small></span>
          <strong className="simulator-duration">{formatFlightDuration(session.durationSeconds)}</strong>
        </button>
      </li>)}</ul>:<p>{t(sessions.length?'За цей період записів немає.':'Тренування ще не записували.')}</p>}
      {message&&<p className="save-message" role="status">{message}</p>}
      <p className="caption">{t('Тренування не додаються до реального нальоту.')}</p>
      <div className="android-screen-action"><button type="button" className="primary" disabled={blocked} onClick={()=>showForm()}><Icon name="plus"/>{t('Додати тренування')}</button></div>
    </>:<>
      {realFlights.length>0?<ul className="android-row-group simulator-journal-rows">{realFlights.map(flight=><li key={flight.droneId+':'+flight.id}>
        <button type="button" className="android-list-link" onClick={()=>onOpenDrone(flight.droneId)}>
          <span><strong>{flight.droneName}</strong><small>{formatDay(flight.date)}{flight.notes?' · '+flight.notes:''}</small></span>
          <strong className="simulator-duration">{formatFlightDuration(flight.durationSeconds)}</strong>
        </button>
      </li>)}</ul>:<p>{t(drones.some(drone=>drone.flights.length)?'За цей період записів немає.':'Польотів ще немає')}</p>}
      <p className="caption">{t('Відкрийте картку борта, щоб додати або змінити реальний політ.')}</p>
    </>}
    {draft&&<EditorForm onRequestClose={closeForm} onSubmit={save} className="full-screen-form android-stage-form simulator-editor" aria-label={formTitle} aria-busy={busy}>
      <h1>{formTitle}</h1>
      <p className="caption">{t(prior?'Внесіть загальний час попередніх тренувань без дат та окремих записів.':'Виберіть симулятор і вкажіть тривалість заняття.')}</p>
      {error&&<p className="warning" role="alert">{error}</p>}
      <AndroidPreferencePicker<SimulatorChoice> title={t('Симулятор')} value={draft.choice} choices={options} disabled={busy||blocked} onChange={choice=>setDraft(current=>current?{...current,choice,simulator:choice==='other'||choice==='unassigned'?'':choice}:current)}/>
      {draft.choice==='other'&&<label>{t('Назва симулятора')}<input value={draft.simulator} maxLength={80} required onChange={e=>setField('simulator',e.target.value)}/></label>}
      {prior?<div className="android-duration-fields">
        <label>{t('Години')}<input type="number" inputMode="numeric" min="0" max={maxPriorSimulatorHours} step="1" required value={draft.priorHours} onChange={e=>setField('priorHours',e.target.value)}/></label>
        <label>{t('Хвилини')}<input type="number" inputMode="numeric" min="0" max="59" step="1" required value={draft.minutes} onChange={e=>setField('minutes',e.target.value)}/></label>
      </div>:<>
      <label>{t('Дата')}<input type="date" value={draft.date} required onChange={e=>setField('date',e.target.value)}/></label>
      <div className="android-duration-fields">
        <label>{t('Хвилини')}<input type="number" inputMode="numeric" min="0" max="1440" step="1" required value={draft.minutes} onChange={e=>setField('minutes',e.target.value)}/></label>
        <label>{t('Секунди')}<input type="number" inputMode="numeric" min="0" max="59" step="1" required value={draft.seconds} onChange={e=>setField('seconds',e.target.value)}/></label>
      </div>
      <div className="actions">
        <button type="button" onClick={()=>bump(5)}>{t('+{0} хв',[5])}</button>
        <button type="button" onClick={()=>bump(10)}>{t('+{0} хв',[10])}</button>
        {!draft.id&&ordered.length>0&&<button type="button" onClick={repeat}>{t('Як минулого разу')}</button>}
      </div>
      <CompactNoteField label={t('Примітка (необов’язково)')} maxLength={8000} value={draft.notes} onChange={e=>setField('notes',e.target.value)}/>
      {draft.id&&<button type="button" className="danger-action" disabled={busy||blocked} onClick={()=>void remove()}>{t('Видалити тренування')}</button>}
      </>}
      <div className="actions">
        <button type="button" disabled={busy} onClick={()=>void closeForm()}>{t('Скасувати')}</button>
        <button className="primary" type="submit" disabled={busy||blocked}>{t(prior?'Зберегти минулий наліт':'Зберегти тренування')}</button>
      </div>
    </EditorForm>}
  </section>;
}
