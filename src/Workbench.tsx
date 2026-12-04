import {Quad} from './Quad';
import {useAppearance} from './useAppearance';
import './web-graphite.css';
import { isAndroid } from './android';
import {AndroidWorkbench} from './AndroidWorkbench';
import type {Page} from './navigation';
export type {Page} from './navigation';
import { useState, type ReactNode } from 'react';
import { UsefulResources } from './UsefulResources';
import { FlightWeather } from './FlightWeather';
import { ChannelCalculator } from './ChannelCalculator';
import { Icon, type IconName } from './Icon';

export type DemoStep = 'drone' | 'history' | 'compare';
const modules: {id:Page; label:string; icon:IconName; description:string}[] = [
  {id:'cabinet',label:'Мої дрони',icon:'inventory',description:'Інвентаризація, наліт, історія конфігурацій, CLI Diff і примітки кожного дрона.'},
  {id:'weather',label:'Погода для польотів',icon:'weather',description:'Прогноз за геопозицією, вітер, опади та оцінка висоти основи хмар.'},
  {id:'resources',label:'Корисні джерела',icon:'book',description:'Документація Betaflight та ExpressLRS, інструкції до компонентів і практичні FPV-посібники.'},
  {id:'calculators',label:'Розподіл каналів',icon:'radio',description:'Відеоканали для групи пілотів із максимальною відстанню між частотами.'},
];
const pages = [{id:'overview' as Page,label:'Welcome',file:'welcome.md',icon:'home' as IconName}, ...modules.map(m=>({...m,file:m.id==='cabinet'?'Мої дрони':m.id==='weather'?'weather.ts':m.id==='resources'?'resources.md':'channels.ts'}))];
export function Workbench(props:Parameters<typeof WebWorkbench>[0]) {
  return isAndroid?<AndroidWorkbench {...props}/>:<WebWorkbench {...props}/>;
}
function WebWorkbench({vault,cabinet,page,onNavigate,notice,demo,onToggleDemo,onResetDemo,demoStep,onDemoStep,saving=false}:{vault:ReactNode;cabinet:ReactNode;page:Page;onNavigate:(page:Page)=>void;notice:string;demo:boolean;onToggleDemo:()=>void;onResetDemo:()=>void;demoStep:DemoStep;onDemoStep:(step:DemoStep)=>void;saving?:boolean}) {
  const appearance=useAppearance();
  const setPage=onNavigate;
  const [guideVisible,setGuideVisible]=useState(true);
  const [explorer,setExplorer]=useState(() => !window.matchMedia('(max-width: 700px)').matches);
  const [workspaceExpanded,setWorkspaceExpanded]=useState(true);
  const [toolsExpanded,setToolsExpanded]=useState(true);
  const activePage=page==='vault'?'cabinet':page;
  const current=pages.find(p=>p.id===activePage)??{file:page==='tools'?'tools':'settings'};

  return <div aria-busy={saving} className="ide-app graphite web-graphite">
    <header className="ide-titlebar"><Quad/><strong>FPV Workbench</strong><span className="title-divider">/</span><span className="title-project">{demo ? 'demo-workspace' : 'fpv-workspace'}</span><select className="web-theme" aria-label="Тема" value={appearance.theme} disabled={appearance.disabled} onChange={event=>appearance.change(event.target.value as 'dark'|'light'|'system')}><option value="dark">Темна</option><option value="light">Світла</option><option value="system">Як у системі</option></select>{!isAndroid&&<button className="demo-toggle" aria-pressed={demo} onClick={onToggleDemo}><Icon name="flask"/>{demo ? 'Вийти з демо' : 'Демо'}</button>}<button className="title-account" aria-label={demo ? 'Демо-кабінет' : 'Мій кабінет'} onClick={()=>setPage('cabinet')}><Icon name="user"/>{demo ? 'Демо-кабінет' : 'Мій кабінет'}</button></header>
    {!isAndroid&&demo && <div className="demo-banner" role="status"><div><strong>Демонстраційний простір</strong><span>Вигадані дрони та CLI-приклади. Зміни діють лише до перезавантаження.</span></div><div className="demo-guide-actions"><button onClick={()=>setGuideVisible(!guideVisible)}>{guideVisible?'Приховати підказки':'Показати підказки'}</button><button onClick={onResetDemo}>Скинути демо</button></div></div>}
    {!isAndroid&&demo&&guideVisible&&<nav className="demo-walkthrough" aria-label="Знайомство з Workbench">{([{id:'drone',title:'1. Обрати дрон',text:'Відкрити картку демодрона та її комплектацію.'},{id:'history',title:'2. Переглянути історію',text:'Побачити snapshot, позначку перевірки й підсумки змін.'},{id:'compare',title:'3. Порівняти конфіги',text:'Відкрити CLI Diff двох останніх snapshot.'}] as const).map(step=><button key={step.id} aria-current={demoStep===step.id?'step':undefined} onClick={()=>onDemoStep(step.id)}><strong>{step.title}</strong><small>{step.text}</small></button>)}</nav>}
    {appearance.error&&<p className="warning" role="alert">{appearance.error}</p>}
    <div className="ide-layout">
      <nav className="activity-bar" aria-label="Інструменти">
        <button aria-label="Показати або приховати провідник" aria-pressed={explorer} aria-controls="project-explorer" aria-expanded={explorer} onClick={()=>setExplorer(!explorer)}><Icon name="explorer"/></button>
        {pages.map(m=><button key={m.id} aria-label={m.label} aria-current={activePage===m.id?'page':undefined} onClick={()=>setPage(m.id)}><Icon name={m.icon}/></button>)}

      </nav>
      <div className={'ide-workarea '+(explorer?'explorer-open':'explorer-hidden')}>
        {explorer&&<aside id="project-explorer" className="project-explorer" aria-label="Explorer">
          <div className="explorer-title">EXPLORER <span>FPV</span></div>
          <button type="button" className="tree-root" aria-expanded={workspaceExpanded} aria-controls="explorer-workspace" onClick={()=>setWorkspaceExpanded(!workspaceExpanded)}><Icon name="chevron" className={'tree-chevron '+(workspaceExpanded?'is-expanded':'')}/><Icon name={workspaceExpanded?'folderOpen':'folder'}/>FPV-WORKSPACE</button>
          <div id="explorer-workspace" hidden={!workspaceExpanded}>
            <button className={'tree-item workspace-entry '+(activePage==='cabinet'?'selected':'')} aria-current={activePage==='cabinet'?'page':undefined} onClick={()=>setPage('cabinet')}><Icon name="inventory" className="file-icon cabinet"/><span>Мої дрони</span></button>
            <button type="button" className="tree-folder" aria-expanded={toolsExpanded} aria-controls="explorer-tools" onClick={()=>setToolsExpanded(!toolsExpanded)}><Icon name="chevron" className={'tree-chevron '+(toolsExpanded?'is-expanded':'')}/><Icon name={toolsExpanded?'folderOpen':'folder'}/>tools</button>
            <div id="explorer-tools" hidden={!toolsExpanded}>{pages.filter(m=>(m.id==='calculators'||m.id==='weather'||m.id==='resources')).map(m=><button key={m.id} className={'tree-item '+(activePage===m.id?'selected':'')} onClick={()=>setPage(m.id)}><Icon name={m.icon} className={'file-icon '+m.id}/><span>{m.id==='weather'?'Погода':m.id==='calculators'?'Відеоканали':m.label}</span></button>)}</div>
            <button className={'tree-item readme '+(page==='overview'?'selected':'')} onClick={()=>setPage('overview')}><Icon name="file" className="file-icon overview"/>welcome.md</button>
          </div>
          <div className="explorer-note"><span className="eyebrow">WORKSPACE</span><p>Дрони, конфігурації, канали та погода — в одному просторі.</p></div>
        </aside>}

        <div className="editor-area"><nav className="editor-tabs" aria-label="Вкладки інструментів">{pages.map(m=><button key={m.id} aria-current={activePage===m.id?'page':undefined} onClick={()=>setPage(m.id)}><Icon name={m.icon} className={'file-icon '+m.id}/>{m.file}</button>)}</nav><div className="breadcrumbs"><span>{demo ? 'demo-workspace' : 'fpv-workspace'}</span><span>/</span>{activePage==='cabinet'?<><span>Мої дрони</span>{page==='vault'&&<><span>/</span><span>Конфігурації</span></>}</>:(activePage==='calculators'||activePage==='weather'||activePage==='resources')?<><span>tools</span><span>/</span><span>{current.file}</span></>:<span>welcome.md</span>}<span className="editor-mode">{page==='vault'?'CLI DIFF':page==='cabinet'?'PERSONAL INVENTORY':page==='overview'?'PREVIEW':page==='weather'?'FLIGHT WEATHER':page==='resources'?'REFERENCE LIBRARY':'CHANNEL ALLOCATOR'}</span></div>
        <div className="editor-content" inert={saving}>{notice&&<p className="warning storage-error" role="alert">{notice}</p>}<div hidden={page!=='cabinet'}>{cabinet}</div><div hidden={page!=='vault'}>{vault}</div><div hidden={page!=='resources'} className="workspace-page"><UsefulResources/></div><div hidden={page!=='weather'} className="workspace-page"><FlightWeather demo={demo}/></div><div hidden={page!=='calculators'} className="workspace-page"><ChannelCalculator demo={demo}/></div>{page==='overview'&&<div className="workspace-page">{page==='overview'?<><div className="welcome-heading"><span className="welcome-comment">// your flight engineering workspace</span><h1>FPV Workbench<span className="cursor-mark">_</span></h1><p>Збирайте. Налаштовуйте. Досліджуйте.</p></div><div className="welcome-columns"><section><h2>Start</h2><button className="welcome-action" onClick={()=>setPage('cabinet')}><Icon name="inventory"/><div>Мої дрони<small>Інвентаризація, наліт, конфігурації та примітки</small></div></button><button className="welcome-action" onClick={()=>setPage('calculators')}><Icon name="radio"/><div>Розподілити відеоканали<small>Оптимальні частоти для одночасного польоту</small></div></button><section className="workspace-note"><span className="eyebrow">LOCAL FIRST</span><p>Ваші конфігурації залишаються у браузері. Експортуйте важливі snapshot для резервної копії.</p></section></section><section><h2>Розділи робочого простору</h2><div className="module-grid">{modules.map(m=><button key={m.id} className="module-card" onClick={()=>setPage(m.id)}><div className="module-top"><Icon name={m.icon} className="module-icon"/><span className="status ready">{m.id==='weather'?'Live forecast':m.id==='resources'?'Довідник':'Local MVP'}</span></div><h2>{m.label}</h2><p>{m.description}</p></button>)}</div></section></div></>:null}</div>}</div></div>
      </div>
    </div>
    <div className="ide-statusbar"><span className="branch-label"><Icon name="branch"/>main</span><span>{demo ? 'ДЕМО · без запису в особистий кабінет' : 'FPV Workbench'}</span><span className="status-spacer"/><span>{demo?'Демо · у пам’яті':page==='vault'?'CLI · локальне сховище':page==='cabinet'?'Кабінет · локальне сховище':page==='overview'?'Welcome':page==='weather'?'Open-Meteo · онлайн':page==='resources'?'Корисні джерела · зовнішні посилання':'Analog VTX · 4.99–5.945 GHz'}</span><span>UTF-8</span><span>{page==='vault'?'Betaflight':page==='cabinet'?'Inventory':'Preview'}</span></div>
  </div>;
}
