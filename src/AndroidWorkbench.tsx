import type {ReactNode} from 'react';
import type {Page} from './navigation';
import {Icon} from './Icon';
import {Quad} from './Quad';
import {useAppearance} from './useAppearance';
import {FlightWeather} from './FlightWeather';
import {ChannelCalculator} from './ChannelCalculator';
import './graphite.css';
export function AndroidWorkbench({vault,cabinet,page,onNavigate,notice,saving=false}:{vault:ReactNode;cabinet:ReactNode;page:Page;onNavigate:(page:Page)=>void;notice:string;saving?:boolean}){
 const appearance=useAppearance();
 const drone=page==='cabinet'||page==='vault';
 const tools=page==='tools'||page==='weather'||page==='calculators';
 return <div className="ide-app native-android graphite" aria-busy={saving}>
  <header className="ide-titlebar"><Quad/><strong>FPV Workbench</strong></header>
  <div className="ide-layout"><div className="editor-area"><main className="editor-content" inert={saving}>
   {notice&&<p className="warning storage-error" role="alert">{notice}</p>}
   <div hidden={page!=='cabinet'}>{cabinet}</div><div hidden={page!=='vault'}>{vault}</div>
   <div hidden={page!=='weather'} className="workspace-page"><FlightWeather/></div>
   <div hidden={page!=='calculators'} className="workspace-page"><ChannelCalculator/></div>
   {page==='tools'&&<section className="workspace-page"><div className="page-heading"><div><h1>Інструменти</h1><p>Налаштування та підготовка до польотів</p></div></div><div className="native-tool-list">
    <button onClick={()=>onNavigate('calculators')}><Icon name="radio"/><div><strong>Розподіл каналів</strong><small>Відеоканали для спільних польотів</small></div><Icon name="chevron"/></button>
    <button onClick={()=>onNavigate('weather')}><Icon name="weather"/><div><strong>Погода для польотів</strong><small>Прогноз, вітер та оцінка висоти хмар</small></div><Icon name="chevron"/></button>
   </div></section>}
   {page==='settings'&&<section className="workspace-page native-settings"><div className="page-heading"><h1>Налаштування</h1></div>
    <section className="surface"><h2>Оформлення</h2><label htmlFor="appearance-theme">Тема</label><select id="appearance-theme" value={appearance.theme} disabled={appearance.disabled} onChange={event=>appearance.change(event.target.value as 'dark'|'light'|'system')}><option value="dark">Темна</option><option value="light">Світла</option><option value="system">Як у системі</option></select>{appearance.error&&<p role="alert">{appearance.error}</p>}</section>
    <section className="surface"><h2>Дані та резервні копії</h2><p>Кабінет і місця польотів зберігаються на пристрої. Для експорту або відновлення відкрийте кабінет.</p><button onClick={()=>onNavigate('cabinet')}><Icon name="inventory"/>Відкрити кабінет</button></section>
    <section className="surface"><h2>Про застосунок</h2><div className="graphite-about"><Quad/><strong>FPV Workbench</strong></div><p>Локальний робочий простір для ваших дронів, конфігурацій та польотів.</p><a href="https://github.com/dlevchuk/fpv-workbench" target="_blank" rel="noreferrer">Репозиторій</a></section>
   </section>}
  </main></div></div>
  <nav className="android-bottom-nav" aria-label="Навігація Android">{([{id:'cabinet',label:'Дрони',icon:'drone',active:drone},{id:'tools',label:'Інструменти',icon:'explorer',active:tools},{id:'settings',label:'Налаштування',icon:'settings',active:page==='settings'}] as const).map(item=><button key={item.id} aria-current={item.active?'page':undefined} onClick={()=>onNavigate(item.id)}><Icon name={item.icon}/><span>{item.label}</span></button>)}</nav>
 </div>;
}
